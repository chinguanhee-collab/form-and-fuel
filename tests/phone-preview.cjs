const { chromium, expect } = require('@playwright/test');
const fs = require('node:fs');
(async () => {
  const url = process.env.FF_PHONE_PREVIEW_URL;
  if (!url) throw Error('Set FF_PHONE_PREVIEW_URL');
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Singapore' });
    const errors = [], accountRequests = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('request', r => { if (/firestore.googleapis.com|identitytoolkit.googleapis.com|securetoken.googleapis.com/.test(r.url())) accountRequests.push(r.url().split('?')[0]); });
    await page.goto(url, { waitUntil: 'networkidle', timeout: 90000 });
    await expect(page.getByText('Sample data · preview workspace', { exact: true })).toBeVisible();
    for (const tab of ['Today', 'Training', 'Muscle', 'Nutrition', 'Progress']) {
      await page.getByRole('tab', { name: tab, exact: true }).click();
      await page.waitForTimeout(350);
      if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw Error(`Overflow on ${tab}`);
    }
    await page.getByRole('button', { name: 'Open your profile', exact: true }).click();
    await expect(page.getByLabel('Date of birth', { exact: true })).toHaveAttribute('type', 'date');
    await expect(page.getByRole('button', { name: 'Sign in with Google', exact: true })).toBeDisabled();
    await expect(page.getByText('Browser preview · Google sign-in is available in the Android APK.', { exact: true })).toBeVisible();
    await page.waitForTimeout(350);
    await page.screenshot({ path: 'test-results/public-phone-profile.png' });
    await page.getByRole('button', { name: 'Close window', exact: true }).click();
    await page.getByRole('tab', { name: 'Today', exact: true }).click();
    await page.waitForTimeout(350);
    await page.screenshot({ path: 'test-results/public-phone-today.png' });
    if (errors.length || accountRequests.length) throw Error(JSON.stringify({errors, accountRequests}));
    const result = { url, viewport: '390x844', fiveTabs: 'passed', sampleLabel: 'passed', googleLoginDisabled: 'passed', accountNetworkRequests: accountRequests.length, pageErrors: errors.length };
    fs.writeFileSync('.artifacts/phone-preview-verification.json', JSON.stringify(result, null, 2));
    console.log(result);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
