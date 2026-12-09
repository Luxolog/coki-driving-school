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
    const pathname = new URL(response.url()).pathname.toLowerCase();
    if (/\.(webp|png|jpe?g|gif|svg)$/.test(pathname)) {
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
        src: img.src, currentSrc: img.currentSrc, complete: img.complete,
        naturalWidth: img.naturalWidth, naturalHeight: img.naturalHeight
      })));
      throw new Error('Image loading failed/timed out on question ' + questionNumber + ': ' + JSON.stringify({
        images: states.map(state => ({ ...state, responses: imageResponses.filter(item => item.url === state.currentSrc || item.url === state.src) })),
        failedRequests, consoleErrors, pageErrors
      }, null, 2), { cause: error });
    }
  }

  try {
    const response = await page.goto('http://127.0.0.1:4173/tests/lux-test.html', { waitUntil: 'networkidle' });
    assert.equal(response.status(), 200, 'Lux Test page must return HTTP 200');
    await page.locator('#studentId').waitFor();
    await page.getByText('68 unique image files checked', { exact: false }).waitFor({ timeout: 30000 });
    const source = await page.evaluate(async () => {
      const bank = await (await fetch('./lux-test.json')).json();
      const key = await (await fetch('./k53-beta-test/answer-key.json')).json();
      return { bank, key: key.answers };
    });
    assert.equal(source.bank.questions.length, 128);
    assert.equal(source.bank.questions.every((q, i) => q.number === i + 1), true, 'Question bank must be sequential 1–128');
    assert.equal(Object.keys(source.key).length, 128, 'Answer key must contain 128 answers');
    for (const q of source.bank.questions) assert.equal(source.key[q.number], q.correctAnswer, 'Answer key mismatch at Q' + q.number);

    await page.locator('#studentId').fill('BROWSER-QA-TEST');
    await page.locator('#start').click();
    let expectedScore = 0;

    for (let number = 1; number <= 128; number++) {
      await page.getByRole('heading', { name: new RegExp('Question ' + number + ' of 128') }).waitFor();
      await waitForImages(number);
      const q = source.bank.questions[number - 1];
      const actualText = (await page.locator('#question').innerText()).trim();
      assert.equal(actualText, q.text, 'Question wording/order mismatch at question ' + number);

      const expectedImageCount = (q.diagramImages || []).length + Object.keys(q.optionImages || {}).length;
      const actualImageCount = await page.locator('#visuals img, #options img').count();
      assert.equal(actualImageCount, expectedImageCount, 'Original image count mismatch on question ' + number);

      if (number === 1) {
        await page.setViewportSize({ width: 390, height: 844 });
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
        assert.equal(overflow, false, 'Mobile question layout must not overflow horizontally');
        await page.setViewportSize({ width: 1365, height: 900 });
      }
      if (number === 55) assert.equal(actualImageCount, 3, 'Q55 must display all three original answer illustrations');
      if (number === 5 || number === 69 || number === 96) assert.ok(actualImageCount > 0, 'Expected original image(s) on Q' + number);

      const selected = 'A';
      if (source.key[number] === selected) expectedScore++;
      await page.locator('#options button.option:not(:disabled)').first().click();
      await page.locator('#next').click();
    }

    await page.locator('#app h1').filter({ hasText: 'Lux Test (Development) result' }).waitFor({ state: 'visible', timeout: 10000 });
    const resultText = await page.locator('#app').innerText();
    assert.ok(resultText.includes(expectedScore + '/128'), 'Displayed score must match answer-key calculation');
    assert.deepEqual(pageErrors, [], 'Browser JavaScript errors');
    assert.deepEqual(failedRequests, [], 'Failed network requests');
    assert.deepEqual(consoleErrors, [], 'Browser console errors');

    await page.setViewportSize({ width: 390, height: 844 });
    const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    assert.equal(mobileOverflow, false, 'Mobile results layout must not overflow horizontally');

    console.log(JSON.stringify({
      result: 'PASS', questionsCompleted: 128, uniqueImageFilesPrechecked: 68,
      answerKeyEntriesVerified: 128, answerKeyMismatches: 0, expectedScore,
      question55ImagesRendered: 3, desktop: 'PASS', mobile: 'PASS',
      imageResponses, pageErrors, consoleErrors, failedRequests
    }, null, 2));
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
