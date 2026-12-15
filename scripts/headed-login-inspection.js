const { chromium } = require('@playwright/test');
const fs = require('fs');
const path = require('path');

async function runLoginInspection() {
  const screenshotDir = path.join(__dirname, 'screenshots');
  if (!fs.existsSync(screenshotDir)) {
    fs.mkdirSync(screenshotDir, { recursive: true });
  }

  console.log('Launching Playwright Chromium in HEADED mode...');
  const browser = await chromium.launch({
    headless: false,
    slowMo: 100, // slight delay so the user can see actions
  });

  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const page = await context.newPage();

  console.log('Navigating to http://localhost:3000/login ...');
  await page.goto('http://localhost:3000/login', { waitUntil: 'networkidle' });

  // Verify page title and header
  const title = await page.title();
  const h1Text = await page.locator('h1').innerText().catch(() => '');
  const url = page.url();
  console.log(`Current URL: ${url}`);
  console.log(`Page Title: ${title}`);
  console.log(`H1 Text: ${h1Text}`);

  // Capture screenshot of login page
  const loginScreenshot = path.join(screenshotDir, '01_login_page.png');
  await page.screenshot({ path: loginScreenshot, fullPage: true });
  console.log(`Saved screenshot: ${loginScreenshot}`);

  // Inspect form elements
  const emailInput = page.locator('input[type="email"], input[name="email"], input[placeholder*="email" i]');
  const passwordInput = page.locator('input[type="password"]');
  const submitBtn = page.locator('button[type="submit"]');

  console.log(`Email input visible: ${await emailInput.isVisible()}`);
  console.log(`Password input visible: ${await passwordInput.isVisible()}`);
  console.log(`Submit button visible: ${await submitBtn.isVisible()}`);

  // Test form validation: submit empty
  console.log('Testing client validation with empty fields...');
  await submitBtn.click();
  await page.waitForTimeout(1000);

  // Test invalid email format
  console.log('Testing validation with invalid email format...');
  await emailInput.fill('invalid-email-format');
  await passwordInput.fill('short');
  await submitBtn.click();
  await page.waitForTimeout(1000);

  const validationScreenshot = path.join(screenshotDir, '02_login_validation.png');
  await page.screenshot({ path: validationScreenshot, fullPage: true });
  console.log(`Saved screenshot: ${validationScreenshot}`);

  // Keep browser alive for 3 seconds so user can see it on screen
  await page.waitForTimeout(3000);
  await browser.close();
  console.log('Login inspection completed successfully.');
}

runLoginInspection().catch(err => {
  console.error('Error during login inspection:', err);
  process.exit(1);
});
