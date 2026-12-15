'use client';

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { apiClient, tokenStorage } from '@/lib/api';
import { AuthUserInfo, AuthResponseData } from '@/lib/api/types';
import { LogoutConfirmModal } from '@/components/auth/logout-confirm-modal';

interface AuthContextValue {
  user: AuthUserInfo | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (data: AuthResponseData) => void;
  logout: () => Promise<void>;
  hasRole: (roles: string | string[]) => boolean;
  hasPermission: (permission: string) => boolean;
  setUser: (user: AuthUserInfo | null) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);
const AUTH_CHANNEL_NAME = 'seg_crm_auth';
const AUTH_SYNC_STORAGE_KEY = 'seg_crm_auth_sync';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [user, setUser] = useState<AuthUserInfo | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();
  const channelRef = useRef<BroadcastChannel | null>(null);

  const hydrateFromSession = useCallback(async () => {
    try {
      let token = tokenStorage.getAccessToken();
      if (!token) {
        token = await apiClient.refreshAccessToken();
      }
      if (!token) {
        tokenStorage.clearTokens();
        setUser(null);
        return;
      }
      const meRes = await apiClient.get<AuthUserInfo>('/auth/me');
      if (meRes?.success && meRes.data) {
        setUser(meRes.data);
      } else {
        tokenStorage.clearTokens();
        setUser(null);
      }
    } catch {
      tokenStorage.clearTokens();
      setUser(null);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    const init = async () => {
      await hydrateFromSession();
      if (isMounted) setIsLoading(false);
    };
    init();

    const handleAuthExpired = () => {
      apiClient.resetSessionState();
      tokenStorage.clearTokens();
      setUser(null);
      if (
        pathname &&
        pathname !== '/' &&
        !pathname.startsWith('/login') &&
        !pathname.startsWith('/forgot-password') &&
        !pathname.startsWith('/reset-password')
      ) {
        router.push(`/login?redirect=${encodeURIComponent(pathname)}`);
      }
    };

    const handleSyncEvent = async (type: 'LOGIN' | 'LOGOUT') => {
      if (!isMounted) return;
      apiClient.resetSessionState();
      tokenStorage.clearTokens();
      if (type === 'LOGOUT') {
        setUser(null);
        return;
      }
      await hydrateFromSession();
    };

    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      const ch = new BroadcastChannel(AUTH_CHANNEL_NAME);
      channelRef.current = ch;
      ch.onmessage = (event) => {
        if (event.data?.type === 'LOGIN' || event.data?.type === 'LOGOUT') {
          void handleSyncEvent(event.data.type);
        }
      };
    }

    const handleStorageChange = (event: StorageEvent) => {
      if (event.key !== AUTH_SYNC_STORAGE_KEY || !event.newValue) return;
      try {
        const parsed = JSON.parse(event.newValue);
        if (parsed?.type === 'LOGIN' || parsed?.type === 'LOGOUT') {
          void handleSyncEvent(parsed.type);
        }
      } catch {
        // Ignore malformed sync payload
      }
    };

    window.addEventListener('seg:auth:expired', handleAuthExpired);
    window.addEventListener('storage', handleStorageChange);
    return () => {
      isMounted = false;
      window.removeEventListener('seg:auth:expired', handleAuthExpired);
      window.removeEventListener('storage', handleStorageChange);
      channelRef.current?.close();
      channelRef.current = null;
    };
  }, [pathname, router, hydrateFromSession]);

  useEffect(() => {
    if (isLoading || user) return;
    if (
      pathname &&
      pathname !== '/' &&
      !pathname.startsWith('/login') &&
      !pathname.startsWith('/forgot-password') &&
      !pathname.startsWith('/reset-password')
    ) {
      router.replace(`/login?redirect=${encodeURIComponent(pathname)}`);
    }
  }, [isLoading, user, pathname, router]);

  const broadcastAuthEvent = useCallback((type: 'LOGIN' | 'LOGOUT') => {
    channelRef.current?.postMessage({ type });
    try {
      localStorage.setItem(AUTH_SYNC_STORAGE_KEY, JSON.stringify({ type, ts: Date.now() }));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const login = useCallback(
    (authData: AuthResponseData) => {
      apiClient.resetSessionState();
      tokenStorage.clearTokens();
      tokenStorage.saveTokens(authData.tokens);
      setUser(authData.user);
      broadcastAuthEvent('LOGIN');
    },
    [broadcastAuthEvent],
  );

  const performLogout = useCallback(async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    apiClient.resetSessionState();
    try {
      await apiClient.post('/auth/logout', {}, { requiresAuth: false });
    } catch {
      // Proceed with local cleanup even if server logout fails
    } finally {
      tokenStorage.clearTokens();
      setUser(null);
      broadcastAuthEvent('LOGOUT');
      setIsLogoutModalOpen(false);
      setIsLoggingOut(false);
      router.replace('/login');
    }
  }, [isLoggingOut, router, broadcastAuthEvent]);

  const logout = useCallback(async () => {
    setIsLogoutModalOpen(true);
  }, []);

  const hasRole = useCallback(
    (roles: string | string[]) => {
      if (!user?.role?.code) return false;
      const list = Array.isArray(roles) ? roles : [roles];
      return list.includes(user.role.code);
    },
    [user],
  );

  const hasPermission = useCallback(
    (permission: string) => {
      if (!user) return false;
      if (
        user.role?.code === 'FOUNDER_SUPER_ADMIN' ||
        user.role?.code === 'ADMIN'
      ) {
        return true;
      }
      if (!user.permissions) return false;
      return user.permissions.includes(permission);
    },
    [user],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isLoading,
        login,
        logout,
        hasRole,
        hasPermission,
        setUser,
      }}
    >
      {children}
      <LogoutConfirmModal
        isOpen={isLogoutModalOpen}
        isSubmitting={isLoggingOut}
        onCancel={() => {
          if (!isLoggingOut) setIsLogoutModalOpen(false);
        }}
        onConfirm={performLogout}
      />
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
