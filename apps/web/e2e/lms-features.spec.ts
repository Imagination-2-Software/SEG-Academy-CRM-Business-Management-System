import { test, expect } from '@playwright/test';

const API_BASE = 'http://localhost:4000/api/v1';
const tokenCache = new Map<string, { accessToken: string; refreshToken: string; user: any }>();

async function apiLogin(request: any, email: string, password: string) {
  const cached = tokenCache.get(email);
  if (cached) return cached;

  const res = await request.post(`${API_BASE}/auth/login`, {
    data: { email, password },
  });
  expect(res.ok()).toBeTruthy();
  const body = await res.json();
  const accessToken = body.data?.tokens?.accessToken || body.data?.accessToken || body.accessToken;
  const refreshToken = body.data?.tokens?.refreshToken || body.data?.refreshToken || '';
  const user = body.data?.user || {
    email,
    fullName: 'Staging User',
    role: { code: 'LMS_MANAGER', name: 'LMS Manager' },
  };
  expect(typeof accessToken).toBe('string');
  expect(accessToken.length).toBeGreaterThan(10);
  const session = { accessToken, refreshToken, user };
  tokenCache.set(email, session);
  return session;
}

test.describe('LMS Selected Features E2E Verification', () => {
  test('1. Unauthenticated request to LMS Manager dashboard returns 401', async ({ request }) => {
    const res = await request.get(`${API_BASE}/lms/manager/dashboard`);
    expect(res.status()).toBe(401);
  });

  test('2. LMS_MANAGER API authorization: allows LMS endpoints, denies Finance & HR (403)', async ({ request }) => {
    const { accessToken: token } = await apiLogin(request, 'lms.manager.staging@seg.local', 'StagingTest@2026!');

    const dashRes = await request.get(`${API_BASE}/lms/manager/dashboard`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(dashRes.status()).toBe(200);
    const dashJson = await dashRes.json();
    expect(dashJson.data?.totalCourses).toBeGreaterThanOrEqual(1);

    const progRes = await request.get(`${API_BASE}/lms/manager/progress`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(progRes.status()).toBe(200);
    const progJson = await progRes.json();
    expect(Array.isArray(progJson.data)).toBeTruthy();

    // Denied Finance & HR APIs (authenticated but forbidden -> 403)
    const finRes = await request.get(`${API_BASE}/invoices`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(finRes.status()).toBe(403);

    const hrRes = await request.get(`${API_BASE}/hr/dashboard`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(hrRes.status()).toBe(403);
  });

  test('3. Student course progress API & cross-batch isolation', async ({ request }) => {
    const { accessToken: tokenA } = await apiLogin(request, 'student.a.staging@seg.local', 'StagingTest@2026!');
    const progRes = await request.get(`${API_BASE}/lms/student/courses-progress`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    expect(progRes.status()).toBe(200);
    const progJson = await progRes.json();
    expect(Array.isArray(progJson.data)).toBeTruthy();
    expect(progJson.data.length).toBeGreaterThanOrEqual(1);
    expect(progJson.data[0].batchCode).toBe('BATCH-LMS-A');

    // Student cannot access LMS Manager endpoints
    const mgrRes = await request.get(`${API_BASE}/lms/manager/dashboard`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    expect(mgrRes.status()).toBe(403);
  });

  test('4. LMS_MANAGER browser dashboard and responsive viewports', async ({ page, request }) => {
    const session = await apiLogin(request, 'lms.manager.staging@seg.local', 'StagingTest@2026!');
    await page.addInitScript((s) => {
      window.sessionStorage.setItem('seg_crm_access_token', s.accessToken);
      if (s.refreshToken) {
        window.localStorage.setItem('seg_crm_refresh_token', s.refreshToken);
      }
      window.localStorage.setItem('seg_crm_user_profile', JSON.stringify(s.user));
    }, session);
    await page.goto('/lms-manager/dashboard');

    for (const vp of [
      { width: 1440, height: 900 },
      { width: 768, height: 1024 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(vp);
      await expect(page.getByText('LMS Manager Dashboard')).toBeVisible();
    }
  });
});
