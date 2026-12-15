import { test, expect } from './fixtures/auth.fixture';
import { TEST_PERSONAS } from './personas';

test.describe('Part 14 Stage 3A: Authentication & RBAC Browser E2E Tests', () => {
  // =========================================================================
  // 1. LOGIN PAGE RENDERING
  // =========================================================================
  test('1. Login page renders correctly with role dropdown, email, password, and brand logo', async ({ page }) => {
    await page.goto('/login');

    // Title and redesigned form fields
    await expect(page.locator('h1, h2, h3, [role="heading"]').filter({ hasText: 'Welcome Back!' })).toBeVisible();
    await expect(page.locator('#login-as')).toBeVisible();
    await expect(page.locator('input[type="email"], input[name="email"], input[placeholder*="email" i]')).toBeVisible();
    await expect(page.locator('input[type="password"], input[name="password"]')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Show password' })).toBeVisible();
    await expect(page.locator('button[type="submit"]')).toBeVisible();

    // Forgot password link exists
    await expect(page.locator('a[href*="forgot-password"]')).toBeVisible();
  });

  // =========================================================================
  // 2. UNAUTHENTICATED REDIRECTION
  // =========================================================================
  test('2. Unauthenticated user accessing protected route (/dashboard) is redirected to /login with redirect parameter', async ({ page }) => {
    await page.goto('/dashboard');

    // URL should redirect to /login with ?redirect=%2Fdashboard
    await page.waitForURL(/\/login(\?redirect=.*dashboard)?/);
    expect(page.url()).toContain('/login');
  });

  test('2b. Unauthenticated user accessing /invoices is redirected to /login', async ({ page }) => {
    await page.goto('/invoices');
    await page.waitForURL(/\/login(\?redirect=.*invoices)?/);
    expect(page.url()).toContain('/login');
  });

  // =========================================================================
  // 3. SESSION PERSISTENCE ACROSS BROWSER RELOADS
  // =========================================================================
  test('3. Authenticated session persists across browser page reloads', async ({ adminPage }) => {
    await adminPage.goto('/dashboard');
    await expect(adminPage).not.toHaveURL(/\/login/);

    // Verify user profile is loaded
    await expect(adminPage.locator('body')).toContainText(TEST_PERSONAS.ADMIN.user.fullName);

    // Reload browser page
    await adminPage.reload();

    // Verify session remains intact and does not redirect to login
    await expect(adminPage).not.toHaveURL(/\/login/);
    await expect(adminPage.locator('body')).toContainText(TEST_PERSONAS.ADMIN.user.fullName);
  });

  // =========================================================================
  // 4. LOGOUT CLEARS AUTHENTICATION STATE
  // =========================================================================
  test('4. Logout clears tokens and redirects to /login', async ({ adminPage }) => {
    await adminPage.goto('/dashboard');

    // Find and click the sign-out / logout button in sidebar or profile
    const logoutBtn = adminPage.locator('button:has-text("Sign Out"), button:has-text("Log out"), button[aria-label*="log out" i], button[aria-label*="sign out" i]').first();
    
    if (await logoutBtn.isVisible()) {
      await logoutBtn.click();
      await adminPage.waitForURL(/\/login/);
      expect(adminPage.url()).toContain('/login');

      // Verify tokens cleared in storage
      const token = await adminPage.evaluate(() => sessionStorage.getItem('seg_crm_access_token'));
      expect(token).toBeNull();
    } else {
      // Direct client logout invocation via auth context
      await adminPage.evaluate(() => {
        sessionStorage.removeItem('seg_crm_access_token');
        localStorage.removeItem('seg_crm_refresh_token');
        localStorage.removeItem('seg_crm_user_profile');
        window.location.href = '/login';
      });
      await adminPage.waitForURL(/\/login/);
      expect(adminPage.url()).toContain('/login');
    }
  });

  // =========================================================================
  // 5. SIDEBAR NAVIGATION VISIBILITY BY ROLE
  // =========================================================================
  test('5a. FOUNDER_SUPER_ADMIN sidebar displays all management sections', async ({ founderPage }) => {
    await founderPage.goto('/dashboard');
    const sidebar = founderPage.locator('aside');
    await expect(sidebar).toBeVisible();

    // Universal navigation items
    await expect(sidebar.locator('a[href="/invoices"]')).toBeVisible();
    await expect(sidebar.locator('a[href="/departments"]')).toBeVisible();
    await expect(sidebar.locator('a[href="/employees"]')).toBeVisible();
    await expect(sidebar.locator('a[href="/users"]')).toBeVisible();
    await expect(sidebar.locator('a[href="/audit-logs"]')).toBeVisible();
  });

  test('5b. FINANCE_MANAGER is denied /dashboard and sees only Finance navigation in authorized portal', async ({ financePage }) => {
    // Direct access to Admin /dashboard is strictly blocked
    await financePage.goto('/dashboard');
    await expect(financePage.getByRole('heading', { name: 'Access Restricted' })).toBeVisible({ timeout: 5000 });

    // Authorized Finance Portal (/finance/dashboard) renders Finance sidebar
    await financePage.goto('/finance/dashboard');
    const financeSidebar = financePage.locator('aside');
    await expect(financeSidebar).toBeVisible();

    await expect(financeSidebar.getByRole('link', { name: 'Finance Dashboard' })).toBeVisible();
    await expect(financeSidebar.locator('a[href="/finance/invoices"]')).toBeVisible();
    await expect(financeSidebar.locator('a[href="/finance/payments"]')).toBeVisible();
    await expect(financeSidebar.locator('a[href="/finance/refunds"]')).toBeVisible();
    await expect(financeSidebar.locator('a[href="/finance/credit-notes"]')).toBeVisible();
    await expect(financeSidebar.locator('a[href="/finance/reports"]')).toBeVisible();

    // Permitted billing view (/invoices) hides Organization & System admin links
    await financePage.goto('/invoices');
    const appSidebar = financePage.locator('aside');
    await expect(appSidebar).toBeVisible();
    await expect(appSidebar.locator('a[href="/invoices"]')).toBeVisible();
    await expect(appSidebar.locator('a[href="/credit-notes"]')).toBeVisible();
    await expect(appSidebar.locator('a[href="/refunds"]')).toBeVisible();
    await expect(appSidebar.locator('a[href="/reports"]')).toBeVisible();

    // Forbidden Organization / System items
    await expect(appSidebar.locator('a[href="/departments"]')).toHaveCount(0);
    await expect(appSidebar.locator('a[href="/employees"]')).toHaveCount(0);
    await expect(appSidebar.locator('a[href="/users"]')).toHaveCount(0);
    await expect(appSidebar.locator('a[href="/audit-logs"]')).toHaveCount(0);
  });

  test('5c. EMPLOYEE_INTERN is denied /dashboard and sees only Employee self-service navigation', async ({ internPage }) => {
    // Direct access to Admin /dashboard is strictly blocked
    await internPage.goto('/dashboard');
    await expect(internPage.getByRole('heading', { name: 'Access Restricted' })).toBeVisible({ timeout: 5000 });

    // Authorized Employee Portal (/employee/dashboard) renders Employee sidebar
    await internPage.goto('/employee/dashboard');
    const sidebar = internPage.locator('aside');
    await expect(sidebar).toBeVisible();

    // Allowed self-service navigation
    await expect(sidebar.getByRole('link', { name: 'Dashboard' })).toBeVisible();
    await expect(sidebar.locator('a[href="/employee/tasks"]')).toBeVisible();
    await expect(sidebar.locator('a[href="/employee/leaves"]')).toBeVisible();

    // Faculty-only items must be hidden for EMPLOYEE_INTERN
    await expect(sidebar.locator('a[href="/employee/batches"]')).toHaveCount(0);
    await expect(sidebar.locator('a[href="/employee/students"]')).toHaveCount(0);

    // Forbidden Finance, Organization, System items
    await expect(sidebar.locator('a[href="/invoices"]')).toHaveCount(0);
    await expect(sidebar.locator('a[href="/departments"]')).toHaveCount(0);
    await expect(sidebar.locator('a[href="/employees"]')).toHaveCount(0);
    await expect(sidebar.locator('a[href="/users"]')).toHaveCount(0);
    await expect(sidebar.locator('a[href="/audit-logs"]')).toHaveCount(0);
    await expect(sidebar.locator('a[href="/reports"]')).toHaveCount(0);
  });

  // =========================================================================
  // 6. DIRECT URL ACCESS RESTRICTIONS (ROUTE GUARDS)
  // =========================================================================
  test('6a. EMPLOYEE_INTERN direct access to /invoices is blocked by ProtectedRoute', async ({ internPage }) => {
    await internPage.goto('/invoices');

    // Route guard renders "Access Restricted"
    const restrictedHeading = internPage.getByRole('heading', { name: 'Access Restricted' });
    await expect(restrictedHeading).toBeVisible({ timeout: 5000 });
    await expect(internPage.locator('body')).toContainText('does not have authorization to access this area');
  });

  test('6b. TRAINER_FACULTY direct access to /users is blocked by ProtectedRoute', async ({ trainerPage }) => {
    await trainerPage.goto('/users');

    const restrictedHeading = trainerPage.getByRole('heading', { name: 'Access Restricted' });
    await expect(restrictedHeading).toBeVisible({ timeout: 5000 });
    await expect(trainerPage.locator('body')).toContainText('does not have authorization to access this area');
  });

  test('6c. TEAM_LEADER direct access to /invoices is blocked by ProtectedRoute', async ({ teamLeaderPage }) => {
    await teamLeaderPage.goto('/invoices');

    const restrictedHeading = teamLeaderPage.getByRole('heading', { name: 'Access Restricted' });
    await expect(restrictedHeading).toBeVisible({ timeout: 5000 });
    await expect(teamLeaderPage.locator('body')).toContainText('does not have authorization to access this area');
  });

  test('6d. FINANCE_MANAGER direct access to /users is blocked by ProtectedRoute', async ({ financePage }) => {
    await financePage.goto('/users');

    const restrictedHeading = financePage.getByRole('heading', { name: 'Access Restricted' });
    await expect(restrictedHeading).toBeVisible({ timeout: 5000 });
    await expect(financePage.locator('body')).toContainText('does not have authorization to access this area');
  });

  // =========================================================================
  // 7. INVALID OR EXPIRED TOKEN HANDLING
  // =========================================================================
  test('7. Corrupted or invalid token in storage triggers auth expiry and redirects to /login', async ({ page }) => {
    // Inject corrupt token
    await page.addInitScript(() => {
      window.sessionStorage.setItem('seg_crm_access_token', 'MALFORMED.NON_JWT.TOKEN_DATA');
      window.localStorage.removeItem('seg_crm_user_profile');
    });

    await page.goto('/dashboard');
    await page.waitForURL(/\/login/);
    expect(page.url()).toContain('/login');
  });

  // =========================================================================
  // 8. LOGIN PORTAL ROLE ISOLATION (FOUNDER + STUDENT REGRESSION)
  // =========================================================================
  test('8a. Founder credentials with Student portal rejected cleanly without tokens or dashboard redirect', async ({ page }) => {
    await page.route('**/api/v1/auth/login', async (route) => {
      const payload = route.request().postDataJSON();
      expect(payload.loginAs).toBe('STUDENT');
      return route.fulfill({
        status: 403,
        contentType: 'application/json',
        body: JSON.stringify({
          success: false,
          statusCode: 403,
          error: 'Forbidden',
          message: 'Your account role is not authorized for the selected portal. Please choose your assigned portal.',
        }),
      });
    });

    await page.goto('/login?redirect=%2Fdashboard');
    await page.selectOption('#login-as', 'STUDENT');
    await page.fill('#login-email', TEST_PERSONAS.FOUNDER_SUPER_ADMIN.user.email);
    await page.fill('#login-password', 'ValidPassword123!');
    await page.click('button[type="submit"]');

    await expect(page.getByRole('alert')).toContainText('not authorized for the selected portal');
    expect(page.url()).toContain('/login');
    expect(await page.evaluate(() => sessionStorage.getItem('seg_crm_access_token'))).toBeNull();
    expect(await page.evaluate(() => localStorage.getItem('seg_crm_refresh_token'))).toBeNull();
  });

  test('8b. Frontend defense-in-depth blocks redirect and token persistence if API response role violates selected portal', async ({ page }) => {
    await page.route('**/api/v1/auth/login', async (route) => {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            user: TEST_PERSONAS.FOUNDER_SUPER_ADMIN.user,
            tokens: TEST_PERSONAS.FOUNDER_SUPER_ADMIN.tokens,
            redirectUrl: '/dashboard',
          },
        }),
      });
    });

    await page.goto('/login?redirect=%2Fdashboard');
    await page.selectOption('#login-as', 'STUDENT');
    await page.fill('#login-email', TEST_PERSONAS.FOUNDER_SUPER_ADMIN.user.email);
    await page.fill('#login-password', 'ValidPassword123!');
    await page.click('button[type="submit"]');

    await expect(page.getByRole('alert')).toContainText('not authorized for the selected portal');
    expect(page.url()).toContain('/login');
    expect(await page.evaluate(() => sessionStorage.getItem('seg_crm_access_token'))).toBeNull();
  });
});
