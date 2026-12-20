// Static site tests. No connection to a remote Manager or Cloudflare account.
const { chromium } = require('playwright');
const fs = require('node:fs'),
  path = require('node:path'),
  http = require('node:http');
const assert = require('node:assert/strict');
const rules = fs
  .readFileSync('dist/_headers', 'utf8')
  .trim()
  .split('\n\n')
  .map((section) => {
    const [route, ...rows] = section.split('\n');
    return [
      route,
      Object.fromEntries(
        rows.map((row) => {
          let i = row.indexOf(':');
          return [row.slice(0, i).trim().toLowerCase(), row.slice(i + 1).trim()];
        }),
      ),
    ];
  });
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};
const server = http.createServer((req, res) => {
  let url = new URL(req.url, 'http://127.0.0.1').pathname;
  if (url === '/') url = '/index.html';
  const name = 'dist' + url;
  if (!fs.existsSync(name) || !fs.statSync(name).isFile()) {
    res.writeHead(404);
    res.end();
    return;
  }
  let headers = { 'content-type': mime[path.extname(name)] || 'application/octet-stream' };
  for (const [route, h] of rules) if (route === '/*' || route === url) Object.assign(headers, h);
  res.writeHead(200, headers);
  res.end(fs.readFileSync(name));
});
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
  try {
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const site = 'http://127.0.0.1:' + server.address().port + '/';
    const p = await browser.newPage();
    p.setDefaultTimeout(4500);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    const image = async (n) => {
      if (process.env.PREVIEW_DIR)
        await p.screenshot({ path: path.join(process.env.PREVIEW_DIR, n + '.png') });
    };
    await p.goto(site);
    await p.evaluate(() => document.fonts.ready);
    for (const width of [1440, 1120, 890, 770, 390, 350]) {
      await p.setViewportSize({ width, height: width > 600 ? 960 : 860 });
      assert.ok(
        await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        'overflow ' + width,
      );
      await image('home' + width);
    }
    await p.click('#open-extension');
    await p.waitForSelector('dialog[open]');
    const [file] = await Promise.all([p.waitForEvent('download'), p.click('a[download]')]);
    assert.equal(file.suggestedFilename(), 'SocialClipper-1.1.0-Chrome.zip');
    assert.deepEqual(fs.readFileSync(await file.path()), fs.readFileSync('dist/' + file.suggestedFilename()));
    await p.click('#close');
    await p.click('.hero a.orange');
    await p.waitForSelector('.empty');
    await p.click('[data-act=new]');
    await p.fill('[name=title]', 'Writing a better post');
    await p.fill('[name=text]', 'My source text');
    await p.click('summary');
    await p.fill('[name=note]', 'PRIVATE');
    await p.click('[data-act=saveDraftFromClip]');
    await p.waitForSelector('#draftForm');
    await p.fill('input[type=date]', '2098-02-14');
    await p.click('[data-act=sendDraft]');
    await p.waitForSelector('#modalHeading:text("Social Manager")');
    assert.ok(!(await p.locator('#modal').innerText()).includes('PRIVATE'));
    await p.click('[data-act=close]');
    await p.waitForSelector('.selected span');
    await p.reload();
    await p.waitForSelector('.card');
    // Simulate content script registration in the unit test and check one-item export.
    await p.evaluate(() => {
      document.documentElement.dataset.clipperVersion = '1.1.0';
    });
    await p.click('[data-act=details]');
    await p.click('[data-act=sendClip]');
    const transfer = JSON.parse(await p.locator('[data-clipper=review]').getAttribute('data-item'));
    assert.equal(transfer.kind, 'clip');
    assert.equal(transfer.text, 'My source text');
    assert.equal(transfer.note, undefined);
    await p.goto(site + 'workspace.html?view=Calendar');
    await p.waitForSelector('.calendar');
    await p.goto(site + 'workspace.html?view=Drafts');
    await p.waitForSelector('.draft');
    await p.click('[data-act=draft]');
    await p.evaluate(() => {
      document.documentElement.dataset.clipperVersion = '1.1.0';
    });
    await p.click('[data-act=sendDraft]');
    const draft = JSON.parse(await p.locator('[data-clipper=review]').getAttribute('data-item'));
    assert.equal(draft.day, '2098-02-14');
    assert.ok(!JSON.stringify(draft).includes('PRIVATE'));
    assert.deepEqual(errors, []);
    console.log(
      'PASS site, download, six widths, calendar, reload, private-note exclusion, single-item review',
    );
  } finally {
    await browser.close();
    server.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
