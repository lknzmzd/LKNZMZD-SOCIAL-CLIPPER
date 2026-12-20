// Optional smoke test for full desktop Chromium with MV3 support.
const { chromium } = require('playwright');
const path = require('node:path');
const assert = require('node:assert/strict');
(async () => {
  const dir = path.resolve('extensions/chrome');
  const context = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    headless: true,
    executablePath: process.env.CHROMIUM || undefined,
    ignoreDefaultArgs: ['--disable-extensions'],
    args: ['--disable-extensions-except=' + dir, '--load-extension=' + dir],
  });
  try {
    const worker =
      context.serviceWorkers()[0] || (await context.waitForEvent('serviceworker', { timeout: 10000 }));
    const manifest = await worker.evaluate(() => chrome.runtime.getManifest());
    assert.equal(manifest.name, 'LKNZMZD Social Clipper');
    const page = await context.newPage();
    await page.goto(worker.url().replace('worker.js', 'index.html'));
    await page.click('[data-act=new]');
    await page.fill('input[name=title]', 'Unpacked installation smoke test');
    await page.click('[data-act=saveDraftFromClip]');
    await page.click('#draftForm button[type=submit]');
    await page.waitForSelector('.card.draft');
    await page.reload();
    await page.waitForSelector('.card');
    const data = await worker.evaluate(async () => (await chrome.storage.local.get('library')).library);
    assert.equal(data.clips.length, 1);
    assert.equal(data.drafts.length, 1);
    console.log('PASS real extension worker, extension origin, draft and chrome.storage.local');
  } finally {
    await context.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
