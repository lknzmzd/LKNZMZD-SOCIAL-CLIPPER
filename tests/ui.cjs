const { chromium } = require('playwright');
const path = require('node:path');
const assert = require('node:assert/strict');
const S = require('../extensions/chrome/core.js');
const locationFor = (file) => 'file://' + path.resolve(file);
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
  const page = await browser.newPage({ viewport: { width: 1440, height: 950 } });
  const faults = [];
  page.on('pageerror', (err) => faults.push(err.message));
  page.setDefaultTimeout(3500);
  const click = (act) =>
    page
      .locator('[data-act="' + act + '"]')
      .first()
      .click();
  const nav = (view) => page.click('[data-view="' + view + '"]');
  const fill = (name, text) => page.fill('[name="' + name + '"]', text);
  const shot = async (label) => {
    if (process.env.PREVIEW_DIR)
      await page.screenshot({ path: path.join(process.env.PREVIEW_DIR, label + '.png') });
  };
  const check = async (sel, count = 1) => {
    await page.waitForFunction(([s, n]) => document.querySelectorAll(s).length === n, [sel, count]);
  };
  try {
    await page.goto(locationFor('demo.html'));
    await page.waitForSelector('.card');
    await check('.card', 9);
    await click('list');
    await check('.list .card', 9);
    await click('grid');
    await page.fill('#search', 'Week of behind');
    await check('.card');
    await page.fill('#search', '');
    await page.click('[data-type=Highlight]');
    await check('.card', 2);
    await click('fav');
    await nav('Favorites');
    await check('.card', 4);
    await nav('All clips');
    await click('sort');
    await page.click('[data-type="Oldest first"]');
    await click('collection');
    await fill('name', 'Education');
    await page.click('#collectionForm button[type=submit]');
    await click('new');
    await fill('title', 'Learning "notes" <test>');
    await fill('text', 'Start small. Ask learners what changed. Measure progress.');
    await page.click('summary');
    await fill('note', 'Never send this private reminder.');
    await page.click('#clipForm button[type=submit]');
    await check('.card');
    await check('.card test', 0);
    await click('generate');
    assert.ok(!(await page.inputValue('textarea[name=text]')).includes('private reminder'));
    await page.selectOption('#format', 'Brief');
    await click('regenerate');
    assert.ok((await page.inputValue('textarea[name=text]')).includes('•'));
    const day = S.dateKey(S.at(new Date(), 5));
    await fill('day', day);
    await page.click('#draftForm button[type=submit]');
    await page.waitForSelector('.calendar');
    await check('.selected span');
    await shot('calendar');
    await click('draft');
    await click('download');
    await click('close');
    await nav('All clips');
    await click('generate');
    await fill('day', day);
    await page.click('#draftForm button[type=submit]');
    await page.waitForSelector('#error:not([hidden])');
    await click('close');
    await page.reload();
    await page.waitForSelector('.card');
    await check('.card', 10);
    await nav('Drafts');
    await check('.card', 4);
    await click('draft');
    await click('sendDraft');
    await page.waitForSelector('#modalHeading:text("Social Manager")');
    await click('close');
    await nav('All clips');
    await click('more');
    await page.click('#menu [data-act=trash]');
    await click('remove');
    await check('.card', 9);
    await click('settings');
    await click('reset');
    await click('doReset');
    for (const width of [1440, 1100, 910, 768, 390, 350]) {
      await page.setViewportSize({ width, height: 890 });
      await page.waitForTimeout(300);
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        'overflow ' + width,
      );
      if (width === 390) await shot('phone');
    }
    await page.click('.top [data-act=drawer]');
    await nav('Drafts');
    await click('draft');
    await shot('mobile-edit');
    console.log(
      'PASS library, draft, private note, filters, favorites, date conflict, calendar, persistence, mobile',
    );
    // Simulate just the action/active tab and storage API. Render the real extension UI.
    await page.addInitScript(() => {
      const state = {};
      window.chrome = window.chrome || {};
      const active = {
        url: 'https://example.org/article?utm_medium=ads&token=secret',
        title: 'Testing',
        id: 10,
      };
      window.chrome.storage = {
        local: { get: async (k) => ({ [k]: state[k] }), set: async (o) => Object.assign(state, o) },
        onChanged: { addListener: () => {} },
      };
      window.chrome.tabs = { query: async () => [active] };
      window.jobs = [];
      window.chrome.permissions = { request: async () => true, remove: async () => true };
      window.chrome.runtime = {
        sendMessage: async (msg) => {
          window.jobs.push(msg);
          return msg.job.kind === 'check'
            ? { name: 'Test', mode: 'DRY RUN', native: true }
            : { ref: 'Draft #1', path: '/?view=all#post-1' };
        },
      };
      window.chrome.scripting = {
        executeScript: async () => [
          { result: { title: 'A new idea', selection: true, text: 'This is a test selection.' } },
        ],
      };
    });
    await page.setViewportSize({ width: 390, height: 600 });
    await page.goto(locationFor('extensions/chrome/popup.html'));
    await shot('popup');
    assert.equal(await page.inputValue('[name=type]'), 'Highlight');
    assert.equal(await page.inputValue('[name=url]'), 'https://example.org/article');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 390));
    await page.click('#clipForm button[type=submit]');
    await page.waitForSelector('.saved');
    await page.goto(locationFor('extensions/chrome/index.html'));
    await page.waitForSelector('.empty');
    await click('new');
    await fill('title', 'My idea');
    await page.click('summary');
    await fill('note', 'do not upload');
    await click('saveDraftFromClip');
    await page.waitForSelector('#draftForm');
    await page.click('#draftForm button[type=submit]');
    await page.waitForSelector('.draft');
    await check('.draft');
    console.log('PASS popup capture with simulated selection and extension storage');
    await click('draft');
    await click('sendDraft');
    await page.waitForSelector('#origin');
    await click('connect');
    await page.waitForSelector('.sendtext');
    assert.equal(await page.evaluate(() => window.jobs.length), 1);
    await click('confirmSend');
    await page.waitForSelector('#modalHeading:text("Saved in Social Manager")');
    const jobs = await page.evaluate(() => window.jobs);
    assert.deepEqual(
      jobs.map((x) => x.job.kind),
      ['check', 'draft'],
    );
    assert.ok(!JSON.stringify(jobs).includes('do not upload'));
    console.log('PASS approval, Manager message payload, private notes omitted');
    assert.deepEqual(faults, []);
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
