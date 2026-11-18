const { chromium, expect } = require('@playwright/test');
(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('https://romance-miss-kent-pen.trycloudflare.com/install.html', { waitUntil: 'networkidle', timeout: 60000 });
    await expect(page.locator('#status')).toContainText(/Waiting for Expo|Building your app|Checking the APK|Your APK is ready/);
    const status = await page.request.get('https://romance-miss-kent-pen.trycloudflare.com/apk-status.json');
    const live = await status.json();
    if (live.status !== 'FINISHED') await expect(page.locator('#download')).toBeHidden();
    if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw Error('Phone layout overflow');
    await page.screenshot({path:'test-results/apk-install-page.png'});
    // Exercise the ready state with a browser-only fixture; no APK is downloaded.
    await page.route('**/apk-status.json', route => route.fulfill({json:{status:'FINISHED',url:'https://expo.dev/artifacts/eas/test-only.apk',bytes:1000000}}));
    await page.reload({waitUntil:'networkidle'});
    await expect(page.locator('#download')).toBeVisible();
    await expect(page.locator('#download')).toHaveAttribute('href','https://expo.dev/artifacts/eas/test-only.apk');
    if(errors.length)throw Error(errors.join('\n'));
    console.log({liveStatus:live.status,phoneLayout:'passed',readyStateFixture:'passed',pageErrors:0});
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
