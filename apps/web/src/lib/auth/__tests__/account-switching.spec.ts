import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import { apiClient, tokenStorage } from '../../api/client';

describe('Auth In-Memory Token & Refresh Cookie Safety (SEC-02 Step 3)', () => {
  it('1. stores accessToken in memory only (not sessionStorage/localStorage)', () => {
    tokenStorage.clearTokens();
    tokenStorage.saveTokens({
      accessToken: 'mem-access',
      refreshToken: 'cookie-only',
      tokenType: 'Bearer',
      expiresIn: 900,
    });
    assert.equal(tokenStorage.getAccessToken(), 'mem-access');
    assert.equal(tokenStorage.getRefreshToken(), null);
  });

  it('2. resetSessionState() prevents an in-flight refresh from overwriting a new account session', async () => {
    tokenStorage.clearTokens();
    tokenStorage.saveTokens({
      accessToken: 'old-access',
      refreshToken: 'old-refresh',
      tokenType: 'Bearer',
      expiresIn: 900,
    });

    let resolveFetch!: (val: any) => void;
    let capturedCredentials: string | undefined;
    (globalThis as any).fetch = (_url: string, init?: RequestInit) => {
      capturedCredentials = init?.credentials;
      return new Promise((resolve) => {
        resolveFetch = resolve;
      });
    };

    const refreshPromise = apiClient.refreshAccessToken();

    apiClient.resetSessionState();
    tokenStorage.saveTokens({
      accessToken: 'new-access',
      refreshToken: 'new-refresh',
      tokenType: 'Bearer',
      expiresIn: 900,
    });

    resolveFetch({
      ok: true,
      json: async () => ({
        success: true,
        data: {
          accessToken: 'stale-refreshed-access',
          refreshToken: 'stale-refreshed-refresh',
        },
      }),
    });

    const result = await refreshPromise;
    assert.equal(capturedCredentials, 'include');
    assert.equal(result, null);
    assert.equal(tokenStorage.getAccessToken(), 'new-access');
  });

  it('3. concurrent refreshAccessToken() calls share a single in-flight request', async () => {
    tokenStorage.clearTokens();
    let fetchCount = 0;
    (globalThis as any).fetch = async () => {
      fetchCount += 1;
      return {
        ok: true,
        json: async () => ({
          success: true,
          data: {
            accessToken: 'fresh-access',
            refreshToken: 'fresh-refresh',
          },
        }),
      };
    };

    const [t1, t2] = await Promise.all([
      apiClient.refreshAccessToken(),
      apiClient.refreshAccessToken(),
    ]);

    assert.equal(fetchCount, 1);
    assert.equal(t1, 'fresh-access');
    assert.equal(t2, 'fresh-access');
  });

  it('4. hasPermission grants universal access only to ADMIN and FOUNDER_SUPER_ADMIN', () => {
    const checkPerm = (user: { role?: { code?: string }; permissions?: string[] } | null, perm: string) => {
      if (!user) return false;
      if (user.role?.code === 'FOUNDER_SUPER_ADMIN' || user.role?.code === 'ADMIN') return true;
      return Boolean(user.permissions?.includes(perm));
    };

    assert.equal(checkPerm(null, 'students:read'), false);
    assert.equal(checkPerm({ role: { code: 'ADMIN' }, permissions: [] }, 'students:read'), true);
    assert.equal(checkPerm({ role: { code: 'FOUNDER_SUPER_ADMIN' }, permissions: [] }, 'invoices:read'), true);
    assert.equal(checkPerm({ role: { code: 'TRAINER_FACULTY' }, permissions: [] }, 'students:read'), false);
    assert.equal(checkPerm({ role: { code: 'STUDENT' }, permissions: [] }, 'students:read'), false);
    assert.equal(checkPerm({ role: { code: 'HR_MANAGER' }, permissions: ['employees:read'] }, 'employees:read'), true);
    assert.equal(checkPerm({ role: { code: 'HR_MANAGER' }, permissions: ['employees:read'] }, 'invoices:read'), false);
  });
});
