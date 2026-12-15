import { StandardApiResponse, ApiErrorResponse, AuthTokens } from './types';

class TokenStorage {
  private accessToken: string | null = null;

  getAccessToken(): string | null {
    return this.accessToken;
  }

  setAccessToken(token: string): void {
    this.accessToken = token;
  }

  getRefreshToken(): string | null {
    // Refresh token is managed exclusively via HttpOnly cookie
    return null;
  }

  setRefreshToken(_token: string): void {
    // No-op: refresh token is stored in HttpOnly cookie by the backend
  }

  saveTokens(tokens: AuthTokens): void {
    this.setAccessToken(tokens.accessToken);
  }

  clearTokens(): void {
    this.accessToken = null;
  }
}

export const tokenStorage = new TokenStorage();

export class ApiClientError extends Error {
  statusCode: number;
  errorCategory: string;
  details?: any;
  correlationId?: string;

  constructor(res: ApiErrorResponse) {
    super(res.message || 'API request failed');
    this.name = 'ApiClientError';
    this.statusCode = res.statusCode;
    this.errorCategory = res.error;
    this.details = res.details;
    this.correlationId = res.correlationId;
  }
}

export interface RequestOptions extends RequestInit {
  requiresAuth?: boolean;
  skipGlobalError?: boolean;
}

class ApiClient {
  private baseUrl: string;
  private refreshPromise: Promise<string | null> | null = null;
  private sessionGeneration = 0;

  constructor() {
    this.baseUrl =
      process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';
  }

  /**
   * Invalidates any in-flight refresh request so a stale account's refresh
   * cannot overwrite a newer account's session.
   */
  resetSessionState(): void {
    this.sessionGeneration += 1;
    this.refreshPromise = null;
  }

  private getHeaders(requiresAuth = true, customHeaders: HeadersInit = {}): Headers {
    const headers = new Headers(customHeaders);

    // If body is FormData, browser must set Content-Type with boundary automatically
    if (customHeaders instanceof Headers && customHeaders.has('Content-Type') && customHeaders.get('Content-Type') === 'multipart/form-data') {
      headers.delete('Content-Type');
    } else if (typeof customHeaders === 'object' && !(customHeaders instanceof Headers) && (customHeaders as any)['Content-Type'] === 'multipart/form-data') {
      headers.delete('Content-Type');
    } else if (!headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    if (!headers.has('Accept')) {
      headers.set('Accept', 'application/json');
    }

    if (requiresAuth) {
      const token = tokenStorage.getAccessToken();
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
    }

    return headers;
  }

  /**
   * Refreshes the access token using the stored refresh token.
   * Prevents multiple simultaneous refreshes by returning the single in-flight promise.
   */
  async refreshAccessToken(): Promise<string | null> {
    if (this.refreshPromise) {
      return this.refreshPromise;
    }

    const startGeneration = this.sessionGeneration;
    this.refreshPromise = (async () => {
      try {
        const response = await fetch(`${this.baseUrl}/auth/refresh`, {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({}),
        });

        if (this.sessionGeneration !== startGeneration) {
          return null;
        }

        if (!response.ok) {
          tokenStorage.clearTokens();
          return null;
        }

        const envelope: StandardApiResponse<AuthTokens> = await response.json();
        if (this.sessionGeneration !== startGeneration) {
          return null;
        }
        if (envelope.success && envelope.data) {
          tokenStorage.saveTokens(envelope.data);
          return envelope.data.accessToken;
        }

        tokenStorage.clearTokens();
        return null;
      } catch (err) {
        if (this.sessionGeneration === startGeneration) {
          tokenStorage.clearTokens();
        }
        return null;
      } finally {
        if (this.sessionGeneration === startGeneration) {
          this.refreshPromise = null;
        }
      }
    })();

    return this.refreshPromise;
  }

  async request<T = any>(
    path: string,
    options: RequestOptions = {},
  ): Promise<StandardApiResponse<T>> {
    const { requiresAuth = true, headers: customHeaders, ...rest } = options;
    const url = `${this.baseUrl}${path.startsWith('/') ? path : `/${path}`}`;

    let headers = this.getHeaders(requiresAuth, customHeaders);

    let response = await fetch(url, {
      ...rest,
      credentials: 'include',
      headers,
    });

    // Handle 401 Unauthorized - attempt token refresh once if request was authenticated
    if (response.status === 401 && requiresAuth) {
      const newAccessToken = await this.refreshAccessToken();
      if (newAccessToken) {
        // Retry with refreshed token
        headers = this.getHeaders(requiresAuth, customHeaders);
        response = await fetch(url, {
          ...rest,
          credentials: 'include',
          headers,
        });
      } else {
        // Refresh failed: session expired
        if (typeof window !== 'undefined') {
          tokenStorage.clearTokens();
          // Dispatch custom event so AuthContext can clean up session state
          window.dispatchEvent(new Event('seg:auth:expired'));
        }
      }
    }

    const json = await response.json().catch(() => null);

    if (!response.ok) {
      const errorResponse: ApiErrorResponse = json || {
        success: false,
        statusCode: response.status,
        message: response.statusText || 'Request failed',
        error: 'HttpError',
        timestamp: new Date().toISOString(),
        path,
      };
      throw new ApiClientError(errorResponse);
    }

    return json as StandardApiResponse<T>;
  }

  get<T = any>(path: string, options?: RequestOptions) {
    return this.request<T>(path, { ...options, method: 'GET' });
  }

  post<T = any>(path: string, body?: any, options?: RequestOptions) {
    const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
    return this.request<T>(path, {
      ...options,
      method: 'POST',
      body: isFormData ? body : (body !== undefined ? JSON.stringify(body) : undefined),
      headers: isFormData
        ? { ...(options?.headers || {}), 'Content-Type': 'multipart/form-data' }
        : options?.headers,
    });
  }

  put<T = any>(path: string, body?: any, options?: RequestOptions) {
    return this.request<T>(path, {
      ...options,
      method: 'PUT',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  }

  patch<T = any>(path: string, body?: any, options?: RequestOptions) {
    return this.request<T>(path, {
      ...options,
      method: 'PATCH',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  }

  delete<T = any>(path: string, options?: RequestOptions) {
    return this.request<T>(path, { ...options, method: 'DELETE' });
  }
}

export const apiClient = new ApiClient();
