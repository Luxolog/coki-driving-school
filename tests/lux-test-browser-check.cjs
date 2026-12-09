const { chromium } = require('playwright');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1365, height: 900 } });
  const pageErrors = [];
  const consoleErrors = [];
  const failedRequests = [];
  const imageResponses = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') consoleErrors.push(message.text()); });
  page.on('requestfailed', request => failedRequests.push({ url: request.url(), error: request.failure()?.errorText }));
  page.on('response', response => {
    if (/\\.(?:webp|png|jpe?g|gif|svg)(?:\\?|$)/i.test(response.url())) {
      imageResponses.push({ url: response.url(), status: response.status(), contentType: response.headers()['content-type'] || '' });
    }
  });

  async function waitForImages(questionNumber) {
    const images = page.locator('#visuals img, #options img');
    try {
      await page.waitForFunction(() => {
        const imgs = [...document.querySelectorAll('#visuals img, #options img')];
        return imgs.every(img => img.complete && img.naturalWidth > 0 && img.naturalHeight > 0);
      }, null, { timeout: 15000 });
    } catch (error) {
      const states = await images.evaluateAll(imgs => imgs.map(img => ({
        src: img.src,
        currentSrc: img.currentSrc,
        complete: img.complete,
        naturalWidth: img.naturalWidth,
        naturalHeight: img.naturalHeight
      })));
      const relevant = states.map(state => ({
        ...state,
        responses: imageResponses.filter(item => item.url === state.currentSrc || item.url === state.src)
      }));
      throw new Error('Image loading failed/timed out on question ' + questionNumber + ': ' + JSON.stringify({
        images: relevant,
        failedRequests,
        consoleErrors,
        pageErrors
      }, null, 2), { cause: error });
    }
  }

  try {
    const response = await page.goto('http://127.0.0.1:4173/tests/lux-test.html', { waitUntil: 'networkidle' });
    assert.equal(response.status(), 200, 'Lux Test page must return HTTP 200');
    await page.locator('#studentId').waitFor();
    await page.getByText('68 unique image files checked', { exact: false }).waitFor({ timeout: 30000 });
    await page.locator('#studentId').fill('BROWSER-QA-TEST');
    await page.locator('#start').click();

    for (let number = 1; number <= 128; number++) {
      await page.getByRole('heading', { name: new RegExp('Question ' + number + ' of 128') }).waitFor();
      await waitForImages(number);
      const actualText = (await page.locator('#question').innerText()).trim();
      const bankQuestion = await page.evaluate(async n => {
        const bank = await (await fetch('./lux-test.json')).json();
        return bank.questions.find(q => q.number === n)?.text;
      }, number);
      assert.equal(actualText, bankQuestion, 'Question wording/order mismatch at question ' + number);

      if ([5, 55, 69, 96].includes(number)) {
        const imageCount = await page.locator('#visuals img, #options img').count();
        assert.ok(imageCount > 0, 'Expected original illustration on question ' + number);
      }
      const enabledOption = page.locator('#options button.option:not(:disabled)').first();
      await enabledOption.click();
      await page.locator('#next').click();
    }

    await page.getByRole('heading', { name: /Lux Test \\(Development\\) result/ }).waitFor();
    assert.deepEqual(pageErrors, [], 'Browser JavaScript errors');
    assert.deepEqual(failedRequests, [], 'Failed network requests');
    assert.deepEqual(consoleErrors, [], 'Browser console errors');

    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('#app').screenshot({ path: '/tmp/lux-test-mobile-result.png' });
    const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    assert.equal(mobileOverflow, false, 'Mobile layout must not overflow horizontally');

    console.log(JSON.stringify({
      result: 'PASS',
      questionsCompleted: 128,
      uniqueImageFilesPrechecked: 68,
      imageResponses,
      desktop: 'PASS',
      mobile: 'PASS',
      pageErrors,
      consoleErrors,
      failedRequests
    }, null, 2));
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
