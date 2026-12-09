const { chromium } = require('playwright');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1365, height: 900 } });
  const pageErrors = [];
  const failedRequests = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  page.on('requestfailed', request => failedRequests.push({ url: request.url(), error: request.failure()?.errorText }));
  try {
    await page.goto('http://127.0.0.1:4173/tests/lux-test.html', { waitUntil: 'networkidle' });
    await page.locator('#studentId').waitFor();
    await page.getByText('68 unique image files checked', { exact: false }).waitFor({ timeout: 30000 });
    await page.locator('#studentId').fill('BROWSER-QA-TEST');
    await page.locator('#start').click();

    for (let number = 1; number <= 128; number++) {
      await page.getByRole('heading', { name: new RegExp('Question ' + number + ' of 128') }).waitFor();
      const broken = await page.locator('#visuals img, #options img').evaluateAll(imgs =>
        imgs.filter(img => !img.complete || img.naturalWidth === 0).map(img => img.src)
      );
      assert.deepEqual(broken, [], 'Broken image(s) on question ' + number);
      if ([5, 55, 69, 96].includes(number)) {
        const imageCount = await page.locator('#visuals img, #options img').count();
        assert.ok(imageCount > 0, 'Expected original illustration on question ' + number);
      }
      await page.locator('#options button.option:not(:disabled)').first().click();
      await page.locator('#next').click();
    }

    await page.getByRole('heading', { name: /Lux Test \(Development\) result/ }).waitFor();
    assert.deepEqual(pageErrors, [], 'Browser JavaScript errors');
    assert.deepEqual(failedRequests, [], 'Failed network requests');
    console.log(JSON.stringify({ result: 'PASS', questionsCompleted: 128, pageErrors, failedRequests }, null, 2));
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
