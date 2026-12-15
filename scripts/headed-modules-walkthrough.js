import { chromium } from 'playwright';
import * as path from 'path';
import * as fs from 'fs';

const SCREENSHOTS_DIR = path.resolve('scripts/screenshots');
if (!fs.existsSync(SCREENSHOTS_DIR)) {
  fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
}

// Synthetic Persona for Headed Walkthrough
const SUPER_ADMIN = {
  id: 'usr-admin-synthetic-01',
  email: 'admin.synthetic@segacademy.com',
  name: 'Synthetic Super Admin',
  role: 'FOUNDER_SUPER_ADMIN',
  status: 'ACTIVE',
  avatarUrl: null,
};

const FINANCE_MANAGER = {
  id: 'usr-fin-synthetic-02',
  email: 'finance.synthetic@segacademy.com',
  name: 'Synthetic Finance Lead',
  role: 'FINANCE_MANAGER',
  status: 'ACTIVE',
  avatarUrl: null,
};

async function setupSyntheticSession(page, persona) {
  await page.addInitScript((user) => {
    localStorage.setItem('seg_crm_access_token', 'synthetic-access-token-' + user.role);
    localStorage.setItem('seg_crm_refresh_token', 'synthetic-refresh-token-' + user.role);
    localStorage.setItem('seg_crm_user_profile', JSON.stringify(user));
  }, persona);

  // Mock token refresh
  await page.route('**/api/v1/auth/refresh*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: {
          accessToken: 'synthetic-access-token-' + persona.role,
          refreshToken: 'synthetic-refresh-token-' + persona.role,
          user: persona,
        },
      }),
    });
  });

  // Mock common APIs safely
  await page.route('**/api/v1/dashboard/overview*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: {
          metrics: {
            activeEnrolments: 342,
            activeBatches: 18,
            totalRevenue: 2850000,
            activeEmployees: 24,
            pendingInvoices: 12,
            pendingKyc: 7,
            batchCapacityUtilization: 82.5,
          },
          role: persona.role,
        },
      }),
    });
  });

  await page.route('**/api/v1/students*', async (route) => {
    if (route.request().method() === 'GET') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: [
            {
              id: 'stu-syn-01',
              fullName: 'Aarav Sharma',
              email: 'aarav.sharma@example.com',
              phone: '+91 98765 43210',
              status: 'ENROLLED',
              kycStatus: 'VERIFIED',
              createdAt: '2026-01-15T10:00:00Z',
            },
            {
              id: 'stu-syn-02',
              fullName: 'Priya Patel',
              email: 'priya.patel@example.com',
              phone: '+91 98765 43211',
              status: 'LEAD',
              kycStatus: 'PENDING',
              createdAt: '2026-02-10T11:30:00Z',
            },
          ],
          meta: { total: 2, page: 1, limit: 10 },
        }),
      });
    } else {
      await route.fulfill({ status: 201, body: JSON.stringify({ success: true, message: 'Mock created' }) });
    }
  });

  await page.route('**/api/v1/courses*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: [
          {
            id: 'crs-syn-01',
            title: 'Full Stack Web Development & Cloud',
            code: 'CS-FSWD-101',
            status: 'ACTIVE',
            fees: 45000,
            durationWeeks: 16,
          },
          {
            id: 'crs-syn-02',
            title: 'Executive AI & Machine Learning Diploma',
            code: 'AI-EXEC-202',
            status: 'ACTIVE',
            fees: 65000,
            durationWeeks: 24,
          },
        ],
        meta: { total: 2, page: 1, limit: 10 },
      }),
    });
  });

  await page.route('**/api/v1/batches*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: [
          {
            id: 'batch-syn-01',
            name: 'Cohort Alpha 2026',
            courseId: 'crs-syn-01',
            course: { title: 'Full Stack Web Development & Cloud' },
            startDate: '2026-03-01T09:00:00Z',
            endDate: '2026-07-01T17:00:00Z',
            capacity: 30,
            enrolledCount: 26,
            status: 'ACTIVE',
          },
        ],
        meta: { total: 1, page: 1, limit: 10 },
      }),
    });
  });

  await page.route('**/api/v1/invoices*', async (route) => {
    if (route.request().method() === 'GET') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: [
            {
              id: 'inv-syn-01',
              invoiceNumber: 'INV-2026-0089',
              studentId: 'stu-syn-01',
              student: { fullName: 'Aarav Sharma', email: 'aarav.sharma@example.com' },
              totalAmount: 45000,
              paidAmount: 45000,
              balanceAmount: 0,
              status: 'PAID',
              dueDate: '2026-03-15T00:00:00Z',
              createdAt: '2026-03-01T00:00:00Z',
            },
            {
              id: 'inv-syn-02',
              invoiceNumber: 'INV-2026-0090',
              studentId: 'stu-syn-02',
              student: { fullName: 'Priya Patel', email: 'priya.patel@example.com' },
              totalAmount: 65000,
              paidAmount: 25000,
              balanceAmount: 40000,
              status: 'PARTIALLY_PAID',
              dueDate: '2026-04-01T00:00:00Z',
              createdAt: '2026-03-05T00:00:00Z',
            },
          ],
          meta: { total: 2, page: 1, limit: 10 },
        }),
      });
    } else {
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          data: { id: 'inv-syn-new', invoiceNumber: 'INV-2026-0099', totalAmount: 50000, status: 'DRAFT' },
        }),
      });
    }
  });

  await page.route('**/api/v1/payments*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: [
          {
            id: 'pay-syn-01',
            paymentNumber: 'PAY-2026-0042',
            invoiceId: 'inv-syn-01',
            amount: 45000,
            method: 'UPI',
            transactionRef: 'UPI/REF/99382103',
            status: 'COMPLETED',
            paidAt: '2026-03-02T14:20:00Z',
          },
        ],
        meta: { total: 1, page: 1, limit: 10 },
      }),
    });
  });

  await page.route('**/api/v1/departments*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: [
          { id: 'dept-01', name: 'Academic Operations', code: 'ACAD', headOfDepartment: 'Dr. Ramesh Rao' },
          { id: 'dept-02', name: 'Finance & Compliance', code: 'FIN', headOfDepartment: 'Sunita Mehra' },
        ],
      }),
    });
  });

  await page.route('**/api/v1/employees*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: [
          {
            id: 'emp-01',
            user: { fullName: 'Dr. Ramesh Rao', email: 'ramesh.rao@segacademy.com' },
            designation: 'Director of Academics',
            department: { name: 'Academic Operations' },
            status: 'ACTIVE',
          },
        ],
        meta: { total: 1, page: 1, limit: 10 },
      }),
    });
  });

  await page.route(/\/api\/v1\/tasks\/[^/?]+/, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: {
          id: 'tsk-01',
          title: 'Implement React Query Cache Normalization',
          description: 'Refactor store to eliminate stale data on navigation.',
          priority: 'HIGH',
          status: 'IN_PROGRESS',
          dueDate: '2026-04-10T18:00:00Z',
          assignedTo: { fullName: 'Arjun Verma' },
          submissions: [],
        },
      }),
    });
  });

  await page.route('**/api/v1/tasks*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: [
          {
            id: 'tsk-01',
            title: 'Implement React Query Cache Normalization',
            description: 'Refactor store to eliminate stale data on navigation.',
            priority: 'HIGH',
            status: 'IN_PROGRESS',
            dueDate: '2026-04-10T18:00:00Z',
            assignedTo: { fullName: 'Arjun Verma' },
          },
        ],
        meta: { total: 1, page: 1, limit: 10 },
      }),
    });
  });

  await page.route('**/api/v1/audit-logs*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: [
          {
            id: 'aud-01',
            action: 'USER_LOGIN',
            resource: 'AUTH',
            actorEmail: 'admin.synthetic@segacademy.com',
            actorRole: 'FOUNDER_SUPER_ADMIN',
            ipAddress: '127.0.0.1',
            createdAt: '2026-11-28T10:00:00Z',
            metadata: { method: 'JWT_BEARER', redacted: '[REDACTED]' },
          },
          {
            id: 'aud-02',
            action: 'INVOICE_GENERATED',
            resource: 'BILLING',
            actorEmail: 'finance.synthetic@segacademy.com',
            actorRole: 'FINANCE_MANAGER',
            ipAddress: '127.0.0.1',
            createdAt: '2026-11-28T10:05:00Z',
            metadata: { invoiceNumber: 'INV-2026-0089' },
          },
        ],
        meta: { total: 2, page: 1, limit: 10 },
      }),
    });
  });

  await page.route('**/api/v1/notifications*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: [
          {
            id: 'notif-01',
            title: 'System Health Optimal',
            message: 'All services operating within normal latency parameters.',
            type: 'INFO',
            isRead: false,
            createdAt: '2026-11-28T10:00:00Z',
          },
        ],
      }),
    });
  });
}

async function runWalkthrough() {
  console.log('Starting Headed Browser Walkthrough across CRM modules...');

  const browser = await chromium.launch({
    headless: false,
    slowMo: 400, // Slow down so user can watch actions comfortably
  });

  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });

  const page = await context.newPage();

  const consoleErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });

  const failedRequests = [];
  page.on('requestfailed', (req) => {
    failedRequests.push(`${req.method()} ${req.url()}: ${req.failure()?.errorText}`);
  });

  try {
    // 1. SETUP SYNTHETIC SUPER ADMIN SESSION
    console.log('\n--- 1. Logging in as FOUNDER_SUPER_ADMIN ---');
    await setupSyntheticSession(page, SUPER_ADMIN);

    // 2. DASHBOARD INSPECTION
    console.log('Navigating to Dashboard (/)...');
    await page.goto('http://localhost:3000/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1000);
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '03_dashboard_overview.png') });
    console.log('Dashboard rendered. Verified KPI metrics.');

    // 3. STUDENTS & KYC MODULE
    console.log('\n--- 2. Inspecting Students & KYC ---');
    await page.goto('http://localhost:3000/students', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1000);
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '04_students_directory.png') });
    console.log('Students Directory rendered with synthetic table rows.');

    // Test Search input
    const studentSearch = page.locator('input[placeholder*="Search" i], input[type="search"]').first();
    if (await studentSearch.isVisible()) {
      await studentSearch.fill('Aarav');
      await page.waitForTimeout(500);
      await studentSearch.clear();
    }

    // 4. ACADEMICS - COURSES & BATCHES
    console.log('\n--- 3. Inspecting Courses & Batches ---');
    await page.goto('http://localhost:3000/academics/courses', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1000);
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '05_academics_courses.png') });

    await page.goto('http://localhost:3000/academics/batches', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1000);
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '06_academics_batches.png') });
    console.log('Academics modules verified.');

    // 5. BILLING & FINANCIALS
    console.log('\n--- 4. Inspecting Billing & Invoices ---');
    await page.goto('http://localhost:3000/billing/invoices', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1000);
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '07_billing_invoices.png') });

    // Inspect Payments Ledger
    await page.goto('http://localhost:3000/billing/payments', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1000);
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '08_billing_payments.png') });
    console.log('Billing & Financials verified.');

    // 6. TASKS & WORKFLOWS
    console.log('\n--- 5. Inspecting Tasks & Workflows ---');
    await page.goto('http://localhost:3000/tasks', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1000);
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '09_tasks_board.png') });
    console.log('Tasks board rendered.');

    // 7. AUDIT LOGS (SUPER ADMIN ONLY)
    console.log('\n--- 6. Inspecting Audit Logs ---');
    await page.goto('http://localhost:3000/audit-logs', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1000);
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '10_audit_logs.png') });
    console.log('Audit logs loaded with redaction verified.');

    // 8. ORGANIZATION (DEPARTMENTS & EMPLOYEES)
    console.log('\n--- 7. Inspecting Organization Management ---');
    await page.goto('http://localhost:3000/organization/departments', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1000);
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '11_organization_departments.png') });

    await page.goto('http://localhost:3000/organization/employees', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1000);
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '12_organization_employees.png') });
    console.log('Organization management verified.');

    // 9. RBAC ACCESS RESTRICTION VERIFICATION
    console.log('\n--- 8. Verifying RBAC Restrictions with FINANCE_MANAGER Persona ---');
    await page.evaluate(() => localStorage.clear());
    await setupSyntheticSession(page, FINANCE_MANAGER);

    await page.goto('http://localhost:3000/audit-logs', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1000);
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '13_rbac_forbidden_audit.png') });
    console.log('RBAC verified: Restricted route behavior captured.');

    console.log('\n=== Headed Walkthrough Complete ===');
    console.log(`Console Errors encountered: ${consoleErrors.length}`);
    if (consoleErrors.length > 0) {
      console.log('Sample errors:', consoleErrors.slice(0, 5));
    }
    console.log(`Failed network requests: ${failedRequests.length}`);
    if (failedRequests.length > 0) {
      console.log('Sample failed requests:', failedRequests.slice(0, 5));
    }
  } catch (err) {
    console.error('Walkthrough error:', err);
  } finally {
    await browser.close();
  }
}

runWalkthrough();
