import { test, expect, Page } from '@playwright/test';

const SCREENSHOT_DIR = 'scripts/screenshots';

interface MockPersonaConfig {
  loginAs: string;
  roleCode: string;
  roleName: string;
  redirectUrl: string;
  expectedLandingText: string;
  permissions: string[];
}

const PORTAL_CASES: MockPersonaConfig[] = [
  {
    loginAs: 'ADMIN_FOUNDER',
    roleCode: 'FOUNDER_SUPER_ADMIN',
    roleName: 'Founder & Super Admin',
    redirectUrl: '/dashboard',
    expectedLandingText: 'Operational Overview',
    permissions: ['*:*'],
  },
  {
    loginAs: 'HR_MANAGER',
    roleCode: 'HR_MANAGER',
    roleName: 'HR Manager',
    redirectUrl: '/hr/dashboard',
    expectedLandingText: 'HR Management',
    permissions: ['users:read'],
  },
  {
    loginAs: 'FINANCE_MANAGER',
    roleCode: 'FINANCE_MANAGER',
    roleName: 'Finance Manager',
    redirectUrl: '/finance/dashboard',
    expectedLandingText: 'Finance',
    permissions: ['invoices:read', 'payments:read', 'refunds:read'],
  },
  {
    loginAs: 'EMPLOYEE',
    roleCode: 'EMPLOYEE',
    roleName: 'Employee',
    redirectUrl: '/employee/dashboard',
    expectedLandingText: 'Employee',
    permissions: ['tasks:read'],
  },
  {
    loginAs: 'STUDENT',
    roleCode: 'STUDENT',
    roleName: 'Student',
    redirectUrl: '/student/dashboard',
    expectedLandingText: 'Student',
    permissions: [],
  },
  {
    loginAs: 'FACULTY_ACADEMIC',
    roleCode: 'TRAINER_FACULTY',
    roleName: 'Trainer / Faculty',
    redirectUrl: '/academics/timetable',
    expectedLandingText: 'Timetable & Classroom Scheduling',
    permissions: ['courses:read', 'batches:read'],
  },
];

async function setupGenericApiMocks(page: Page) {
  await page.route('**/api/v1/**', async (route) => {
    const url = route.request().url();
    if (url.includes('/auth/')) {
      return route.fallback();
    }
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        statusCode: 200,
        message: 'OK',
        data: [],
        meta: { page: 1, limit: 20, total: 0, totalPages: 1 },
      }),
    });
  });
}

test.describe('SEG Academy CRM - Login Redesign & Portal Verification', () => {
  test('1. Main URL (/) loads Sign In directly with strict field order and brand elements', async ({ page }) => {
    await page.goto('/');

    // Main heading must be Welcome Back!
    await expect(page.getByRole('heading', { name: 'Welcome Back!' })).toBeVisible();

    // Old role-selection cards should NOT appear on /
    await expect(page.getByText('Institutional Single Sign-On Gateway')).toHaveCount(0);

    // Check all 5 form controls exist in exact top-to-bottom visual order
    const loginAsSelect = page.locator('#login-as');
    const emailInput = page.locator('#login-email');
    const passwordInput = page.locator('#login-password');
    const forgotLink = page.getByRole('link', { name: 'Forgot Password?' });
    const signInButton = page.getByRole('button', { name: /^Sign In$/i });

    await expect(loginAsSelect).toBeVisible();
    await expect(emailInput).toBeVisible();
    await expect(passwordInput).toBeVisible();
    await expect(forgotLink).toBeVisible();
    await expect(signInButton).toBeVisible();

    const boxRole = await loginAsSelect.boundingBox();
    const boxEmail = await emailInput.boundingBox();
    const boxPass = await passwordInput.boundingBox();
    const boxForgot = await forgotLink.boundingBox();
    const boxSubmit = await signInButton.boundingBox();

    expect(boxRole && boxEmail && boxPass && boxForgot && boxSubmit).toBeTruthy();
    expect(boxRole!.y).toBeLessThan(boxEmail!.y);
    expect(boxEmail!.y).toBeLessThan(boxPass!.y);
    expect(boxPass!.y).toBeLessThan(boxForgot!.y);
    expect(boxForgot!.y).toBeLessThan(boxSubmit!.y);

    // Verify exact 6 dropdown options
    const options = await loginAsSelect.locator('option').allInnerTexts();
    expect(options).toEqual([
      'Select your role...',
      'Admin / Founder',
      'HR Manager',
      'Finance Manager',
      'Employee',
      'Student',
      'Faculty / Academic',
    ]);

    // Capture desktop screenshot for report verification
    await page.screenshot({ path: `${SCREENSHOT_DIR}/login_redesign_desktop.png`, fullPage: true });
  });

  test('2. Empty field validation, invalid email validation, and Show/Hide password toggle', async ({ page }) => {
    await page.goto('/');

    let apiCalled = false;
    await page.route('**/api/v1/auth/login', async (route) => {
      apiCalled = true;
      await route.abort();
    });

    // Submit empty form
    await page.getByRole('button', { name: /^Sign In$/i }).click();
    await expect(page.locator('[role="alert"]:not(#__next-route-announcer__)')).toContainText('Please correct the highlighted fields');
    await expect(page.locator('#login-as-error')).toContainText('Please select your portal role');
    await expect(page.locator('#login-email-error')).toContainText('Email address is required');
    await expect(page.locator('#login-password-error')).toContainText('Password is required');
    expect(apiCalled).toBe(false);

    // Invalid email validation
    await page.selectOption('#login-as', 'ADMIN_FOUNDER');
    await page.fill('#login-email', 'not-an-email');
    await page.fill('#login-password', 'ValidPassword123!');
    await page.getByRole('button', { name: /^Sign In$/i }).click();
    await expect(page.locator('#login-email-error')).toContainText('Please enter a valid email address.');
    expect(apiCalled).toBe(false);

    // Show / Hide password icon toggle
    const pwdInput = page.locator('#login-password');
    await expect(pwdInput).toHaveAttribute('type', 'password');
    const toggleBtn = page.getByRole('button', { name: 'Show password' });
    await toggleBtn.click();
    await expect(pwdInput).toHaveAttribute('type', 'text');
    await expect(page.getByRole('button', { name: 'Hide password' })).toBeVisible();
    await page.getByRole('button', { name: 'Hide password' }).click();
    await expect(pwdInput).toHaveAttribute('type', 'password');
  });

  test('3. Loading state, duplicate submission prevention, and backend error feedback', async ({ page }) => {
    await page.goto('/');

    let requestCount = 0;
    await page.route('**/api/v1/auth/login', async (route) => {
      requestCount++;
      await new Promise((r) => setTimeout(r, 350));
      return route.fulfill({
        status: 403,
        contentType: 'application/json',
        body: JSON.stringify({
          success: false,
          statusCode: 403,
          message: 'Your account role is not authorized for the selected portal. Please choose your assigned portal.',
          error: 'Forbidden',
          timestamp: new Date().toISOString(),
          path: '/api/v1/auth/login',
        }),
      });
    });

    await page.selectOption('#login-as', 'ADMIN_FOUNDER');
    await page.fill('#login-email', 'student@segacademy.com');
    await page.fill('#login-password', 'ValidPassword123!');

    const submitBtn = page.locator('button[type="submit"]');
    await submitBtn.click();

    // Button enters disabled loading state immediately
    await expect(submitBtn).toBeDisabled();
    await expect(submitBtn).toContainText('Signing In...');

    // Verify duplicate click while loading does not trigger second request
    await submitBtn.click({ force: true });
    expect(requestCount).toBe(1);

    // Displays role mismatch error safely
    await expect(page.locator('[role="alert"]:not(#__next-route-announcer__)')).toContainText('Your account role is not authorized for the selected portal');
    await expect(submitBtn).toBeEnabled();
  });

  test('4. All 6 role dropdown selections redirect to authorized dashboards and persist across reload', async ({ page }) => {
    await setupGenericApiMocks(page);

    for (const tc of PORTAL_CASES) {
      await page.route('**/api/v1/auth/login', async (route) => {
        const body = route.request().postDataJSON();
        expect(body.loginAs).toBe(tc.loginAs);
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            statusCode: 200,
            message: 'OK',
            data: {
              user: {
                id: `usr-${tc.roleCode}`,
                email: `${tc.roleCode.toLowerCase()}@segacademy.com`,
                fullName: `Verified ${tc.roleName}`,
                role: { id: `role-${tc.roleCode}`, code: tc.roleCode, name: tc.roleName },
                permissions: tc.permissions,
              },
              tokens: {
                accessToken: `mock-jwt-${tc.roleCode}`,
                refreshToken: `mock-refresh-${tc.roleCode}`,
                tokenType: 'Bearer',
                expiresIn: 900,
              },
              redirectUrl: tc.redirectUrl,
            },
          }),
        });
      });

      await page.route('**/api/v1/auth/logout', async (route) => {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, data: { success: true } }),
        });
      });

      await page.goto('/');
      await page.selectOption('#login-as', tc.loginAs);
      await page.fill('#login-email', `${tc.roleCode.toLowerCase()}@segacademy.com`);
      await page.fill('#login-password', 'ValidPassword123!');
      await page.getByRole('button', { name: /^Sign In$/i }).click();

      await page.waitForURL(new RegExp(tc.redirectUrl.replace(/\//g, '\\/')));
      await expect(page.locator('body')).not.toContainText('Access Restricted');

      // Reload verifies persistence
      await page.reload();
      await expect(page).toHaveURL(new RegExp(tc.redirectUrl.replace(/\//g, '\\/')));
      await expect(page.locator('body')).not.toContainText('Access Restricted');

      // Clear session cleanly before next role iteration
      await page.evaluate(() => {
        sessionStorage.clear();
        localStorage.clear();
      });
    }
  });

  test('5. Open redirect protection, protected route redirect, and cross-portal isolation', async ({ page }) => {
    await setupGenericApiMocks(page);

    // Unauthenticated direct access to /hr/dashboard redirects to /login?redirect=...
    await page.goto('/hr/dashboard');
    await page.waitForURL(/\/login\?redirect=%2Fhr%2Fdashboard/);
    await expect(page.locator('#login-as')).toHaveValue('HR_MANAGER');

    // Attempt open redirect via ?redirect=https://evil.com as Student
    await page.route('**/api/v1/auth/login', async (route) => {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            user: {
              id: 'usr-stu',
              email: 'student@segacademy.com',
              fullName: 'Test Student',
              role: { id: 'r-stu', code: 'STUDENT', name: 'Student' },
              permissions: [],
            },
            tokens: {
              accessToken: 'tok-stu',
              refreshToken: 'ref-stu',
              tokenType: 'Bearer',
              expiresIn: 900,
            },
            redirectUrl: '/student/dashboard',
          },
        }),
      });
    });

    await page.goto('/login?redirect=https%3A%2F%2Fevil.com');
    await page.selectOption('#login-as', 'STUDENT');
    await page.fill('#login-email', 'student@segacademy.com');
    await page.fill('#login-password', 'ValidPassword123!');
    await page.getByRole('button', { name: /^Sign In$/i }).click();

    await page.waitForURL(/\/student\/dashboard/);
    expect(page.url()).not.toContain('evil.com');

    // Cross-portal isolation: Student visiting /hr/dashboard or /academics/timetable is blocked
    await page.goto('/hr/dashboard');
    await expect(page.getByRole('heading', { name: 'Access Restricted' })).toBeVisible();

    await page.goto('/academics/timetable');
    await expect(page.getByRole('heading', { name: 'Access Restricted' })).toBeVisible();
  });

  test('6. Forgot Password & Reset Password flows work with safe feedback', async ({ page }) => {
    await page.route('**/api/v1/auth/forgot-password', async (route) => {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            success: true,
            message: 'If an account with that email address exists, a password reset link has been sent.',
          },
        }),
      });
    });

    await page.goto('/');
    await page.getByRole('link', { name: 'Forgot Password?' }).click();
    await page.waitForURL(/\/forgot-password/);
    await expect(page.getByRole('heading', { name: 'Password Recovery' })).toBeVisible();

    await page.screenshot({ path: `${SCREENSHOT_DIR}/forgot_password_page.png`, fullPage: true });

    await page.fill('#forgot-email', 'user@segacademy.com');
    await page.getByRole('button', { name: 'Send Reset Link' }).click();
    await expect(page.getByRole('heading', { name: 'Check Your Inbox' })).toBeVisible();
    await page.getByRole('link', { name: /Back to Sign In/i }).click();
    await page.waitForURL(/\/$/);

    // Missing token on reset-password
    await page.goto('/reset-password');
    await expect(page.getByRole('heading', { name: 'Invalid Reset Request' })).toBeVisible();

    // Valid reset flow with password confirmation check
    await page.route('**/api/v1/auth/reset-password', async (route) => {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: { success: true, message: 'Password updated.' },
        }),
      });
    });

    await page.goto('/reset-password?token=valid-single-use-token-123');
    await page.fill('#new-password', 'NewSecurePass123!');
    await page.fill('#confirm-password', 'MismatchPass123!');
    await page.getByRole('button', { name: 'Update Password' }).click();
    await expect(page.locator('[role="alert"]:not(#__next-route-announcer__)')).toContainText('Passwords do not match.');

    await page.fill('#confirm-password', 'NewSecurePass123!');
    await page.getByRole('button', { name: 'Update Password' }).click();
    await expect(page.getByRole('heading', { name: 'Password Reset Complete' })).toBeVisible();
  });

  test('7. Responsive Mobile & Tablet viewports render cleanly with zero horizontal overflow', async ({ page }) => {
    // Mobile viewport (390x844)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Welcome Back!' })).toBeVisible();

    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(mobileOverflow).toBe(false);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/login_redesign_mobile.png`, fullPage: true });

    // Tablet viewport (768x1024)
    await page.setViewportSize({ width: 768, height: 1024 });
    const tabletOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(tabletOverflow).toBe(false);
  });
});
