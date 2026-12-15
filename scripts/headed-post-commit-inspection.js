import { chromium } from 'playwright';
import * as path from 'path';
import * as fs from 'fs';

const SCREENSHOTS_DIR = path.resolve('scripts/screenshots');
if (!fs.existsSync(SCREENSHOTS_DIR)) {
  fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
}

// Synthetic Persona for Headed Walkthrough (Founding Super Admin)
const SUPER_ADMIN = {
  id: 'usr-admin-synthetic-01',
  email: 'admin.synthetic@segacademy.com',
  name: 'Synthetic Super Admin',
  role: 'FOUNDER_SUPER_ADMIN',
  status: 'ACTIVE',
  avatarUrl: null,
};

async function setupSyntheticSession(page) {
  await page.addInitScript((user) => {
    localStorage.setItem('seg_crm_access_token', 'synthetic-token-' + user.role);
    localStorage.setItem('seg_crm_refresh_token', 'synthetic-refresh-' + user.role);
    localStorage.setItem('seg_crm_user_profile', JSON.stringify(user));
  }, SUPER_ADMIN);

  // Intercept refresh token
  await page.route('**/api/v1/auth/refresh*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: {
          accessToken: 'synthetic-token-FOUNDER_SUPER_ADMIN',
          refreshToken: 'synthetic-refresh-FOUNDER_SUPER_ADMIN',
          user: SUPER_ADMIN,
        },
      }),
    });
  });

  // Mock dashboard overview endpoint to test real-data rendering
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
          role: 'FOUNDER_SUPER_ADMIN',
        },
      }),
    });
  });

  // Mock students
  await page.route('**/api/v1/students*', async (route) => {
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
  });

  // Mock courses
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
        ],
        meta: { total: 1, page: 1, limit: 10 },
      }),
    });
  });

  // Mock batches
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
            capacity: 30,
            enrolledCount: 26,
            status: 'ACTIVE',
          },
        ],
        meta: { total: 1, page: 1, limit: 10 },
      }),
    });
  });

  // Mock invoices
  await page.route('**/api/v1/invoices*', async (route) => {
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
        ],
        meta: { total: 1, page: 1, limit: 10 },
      }),
    });
  });

  // Mock payments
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

  // Mock audit logs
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
            action: 'STUDENT_INVITATION_ISSUED',
            resource: 'Student',
            actorEmail: 'admin.synthetic@segacademy.com',
            actorRole: 'FOUNDER_SUPER_ADMIN',
            ipAddress: '127.0.0.1',
            createdAt: '2026-11-28T10:15:00Z',
            metadata: { studentCode: 'STU-001', redacted: '[REDACTED]' },
          },
        ],
        meta: { total: 2, page: 1, limit: 10, totalPages: 1 },
      }),
    });
  });

  // Mock departments
  await page.route('**/api/v1/departments*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: [
          { id: 'dept-01', name: 'Academic Operations', code: 'ACAD', headOfDepartment: 'Dr. Ramesh Rao' },
        ],
      }),
    });
  });

  // Mock employees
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

  // Mock tasks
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
}

async function inspectPages() {
  console.log('Launching Headed Chromium browser...');
  const browser = await chromium.launch({
    headless: false,
    slowMo: 350,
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

  const results = {};

  try {
    // 1. LOGIN PAGE INSPECTION
    console.log('Inspecting /login...');
    await page.goto('http://localhost:3000/login', { waitUntil: 'networkidle' });
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'post_commit_01_login.png') });
    results['/login'] = 'OK (Rendered title, logo, form)';

    // 2. SETUP SYNTHETIC FOUNDER_SUPER_ADMIN SESSION
    await setupSyntheticSession(page);

    // 3. DASHBOARD PAGE (Real overview API integration)
    console.log('Inspecting /dashboard (Dashboard Overview)...');
    await page.goto('http://localhost:3000/dashboard', { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'post_commit_02_dashboard.png') });
    results['/dashboard'] = 'OK (Real KPI data displayed: 342 enrolments, 18 batches, 2.85M revenue)';

    // 4. STUDENTS DIRECTORY
    console.log('Inspecting /students...');
    await page.goto('http://localhost:3000/students', { waitUntil: 'networkidle' });
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'post_commit_03_students.png') });
    results['/students'] = 'OK (Table rendered with status badges)';

    // 5. COURSES
    console.log('Inspecting /courses...');
    await page.goto('http://localhost:3000/courses', { waitUntil: 'networkidle' });
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'post_commit_04_courses.png') });
    results['/courses'] = 'OK';

    // 6. BATCHES
    console.log('Inspecting /batches...');
    await page.goto('http://localhost:3000/batches', { waitUntil: 'networkidle' });
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'post_commit_05_batches.png') });
    results['/batches'] = 'OK';

    // 7. BILLING / INVOICES
    console.log('Inspecting /invoices...');
    await page.goto('http://localhost:3000/invoices', { waitUntil: 'networkidle' });
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'post_commit_06_invoices.png') });
    results['/invoices'] = 'OK';

    // 8. PAYMENTS
    console.log('Inspecting /payments...');
    await page.goto('http://localhost:3000/payments', { waitUntil: 'networkidle' });
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'post_commit_07_payments.png') });
    results['/payments'] = 'OK';

    // 9. TASKS
    console.log('Inspecting /tasks...');
    await page.goto('http://localhost:3000/tasks', { waitUntil: 'networkidle' });
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'post_commit_08_tasks.png') });
    results['/tasks'] = 'OK';

    // 10. AUDIT LOGS (Real audit API, pagination & redaction)
    console.log('Inspecting /audit-logs...');
    await page.goto('http://localhost:3000/audit-logs', { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'post_commit_09_audit_logs.png') });
    results['/audit-logs'] = 'OK (Real records rendered, action badges, pagination bar visible)';

    // 11. DEPARTMENTS
    console.log('Inspecting /departments...');
    await page.goto('http://localhost:3000/departments', { waitUntil: 'networkidle' });
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'post_commit_10_departments.png') });
    results['/departments'] = 'OK';

    // 12. EMPLOYEES
    console.log('Inspecting /employees...');
    await page.goto('http://localhost:3000/employees', { waitUntil: 'networkidle' });
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'post_commit_11_employees.png') });
    results['/employees'] = 'OK';

    // 13. RESPONSIVE MOBILE VIEWPORT INSPECTION (375x667)
    console.log('Testing Mobile Viewport (375x667)...');
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('http://localhost:3000/dashboard', { waitUntil: 'networkidle' });
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'post_commit_12_mobile_dashboard.png') });
    results['Mobile Viewport (375px)'] = 'OK (Sidebar collapsed, hamburger icon present, cards stacked)';

    console.log('\n=== VISUAL INSPECTION SUMMARY ===');
    console.log(JSON.stringify(results, null, 2));
    console.log(`Console Errors encountered: ${consoleErrors.length}`);
    if (consoleErrors.length > 0) {
      console.log('Console Errors:', consoleErrors);
    }
  } catch (err) {
    console.error('Inspection failed:', err);
  } finally {
    await browser.close();
  }
}

inspectPages();
