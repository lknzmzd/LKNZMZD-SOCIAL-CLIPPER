/* Integration harness. Real Manager HTTP handlers and real HTML form navigation.
   The Chrome tab/permission API is represented by a Playwright adapter. */
const assert = require('node:assert/strict');
const fs = require('node:fs'),
  path = require('node:path'),
  vm = require('node:vm');
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const http = require('node:http');
const { once } = require('node:events');
const SC = require('../extensions/chrome/core.js');
const code = fs.readFileSync('extensions/chrome/manager.js', 'utf8');
const executablePath = process.env.CHROMIUM || undefined;
async function test(browser, dir, web, native) {
  const port = web ? 18766 : 8765;
  const origin = web ? SC.origins[0] : SC.origins[1];
  const proc = spawn(
    process.env.PYTHON || 'python',
    ['-B', 'tests/fixture.py', path.resolve(dir), String(port), ...(web ? ['web'] : [])],
    { stdio: ['ignore', 'pipe', 'inherit'] },
  );
  const ctx = await browser.newContext();
  ctx.setDefaultTimeout(4500);
  const routes = [];
  try {
    const key = await Promise.race([
      once(proc.stdout, 'data').then(([v]) => v.toString().trim()),
      once(proc, 'exit').then(() => {
        throw Error('Manager failed to start');
      }),
    ]);
    // Never let a test contact the real domain. HTTPS is intercepted in the browser,
    // forwarded in memory to the loopback test server with the real web Host header.
    await ctx.route('**/*', async (r) => {
      const req = r.request(),
        u = new URL(req.url());
      if (u.origin !== origin || u.pathname === '/studio/inter.woff2') return r.abort();
      if (req.method() === 'POST') routes.push(u.pathname);
      if (!web) return r.continue();
      const headers = await req.allHeaders();
      const body = req.postDataBuffer();
      return new Promise((resolve, reject) => {
        const local = http.request(
          {
            hostname: '127.0.0.1',
            port,
            path: u.pathname + u.search,
            method: req.method(),
            headers: { ...headers, host: u.host },
          },
          (res) => {
            const chunks = [];
            res.on('data', (c) => chunks.push(c));
            res.on('end', () => {
              const h = { ...res.headers };
              if (h['set-cookie']) h['set-cookie'] = h['set-cookie'][0];
              r.fulfill({ status: res.statusCode, headers: h, body: Buffer.concat(chunks) }).then(
                resolve,
                reject,
              );
            });
          },
        );
        local.on('error', reject);
        local.end(body);
      });
    });
    let tab, session;
    const chrome = {
      permissions: { contains: async () => true },
      tabs: {
        create: async ({ url }) => {
          tab = await ctx.newPage();
          await tab.goto(url);
          session = await ctx.newCDPSession(tab);
          return { id: 1 };
        },
        get: async () => ({
          status: await tab.evaluate(() => document.readyState).catch(() => 'loading'),
          url: tab.url(),
          active: false,
        }),
        update: async (id, { url }) => {
          if (url) await tab.goto(url);
        },
        remove: async () => tab.close(),
      },
      scripting: {
        executeScript: async ({ func, args }) => {
          const { frameTree } = await session.send('Page.getFrameTree');
          const { executionContextId } = await session.send('Page.createIsolatedWorld', {
            frameId: frameTree.frame.id,
            worldName: 'clipper-test',
          });
          const expression = '(' + func.toString() + ')(...' + JSON.stringify(args) + ')';
          const out = await session.send('Runtime.evaluate', {
            contextId: executionContextId,
            expression,
            returnByValue: true,
          });
          if (out.exceptionDetails) throw Error(out.exceptionDetails.exception.description);
          return [{ result: out.result.value }];
        },
      },
    };
    const contact = vm.runInNewContext(code + '\ncontact', { chrome, SC, URL, setTimeout });
    const call = (job) => contact(origin, job);
    if (web) {
      await assert.rejects(call({ kind: 'check' }), /Sign in/);
      await tab.fill('#key', key);
      await Promise.all([tab.waitForURL(origin + '/'), tab.click('button')]);
      await tab.close();
    }
    const account = await call({ kind: 'check' });
    assert.equal(account.mode, 'DRY RUN');
    assert.equal(account.native, native);
    const clip = {
      type: 'Highlight',
      title: 'Testing <html>',
      url: 'https://example.org/',
      text: '<img src=x> hello\nAzərbaycan & 🏔️',
    };
    const job = { kind: 'clip', account, clip, content: SC.sourceText(clip) };
    assert.equal((await call(job)).ref, native ? 'Clip #1' : 'Draft #1');
    assert.equal((await call(job)).ref, native ? 'Clip #1' : 'Draft #1');
    const day = SC.dateKey();
    const draft = {
      kind: 'draft',
      day,
      pillar: 'engineering',
      content: 'Line 1 — 你好\n\nLine 2 🔖 & <test>',
      topic: 'Local plan',
      account,
    };
    assert.equal((await call(draft)).day, day);
    await assert.rejects(call({ ...draft, content: 'Do not overwrite' }), /already has a topic/);
    await assert.rejects(call({ ...job, account: { ...account, mode: 'LIVE' } }), /changed/);
    const p = await ctx.newPage();
    await p.goto(origin + '/?view=all&week=' + day + '&month=' + day.slice(0, 7));
    assert.equal(await p.locator('.post-card').count(), native ? 1 : 2);
    assert.equal(await p.locator('#clips details').count(), native ? 1 : 0);
    assert.equal(await p.locator('#calendar a.event').count(), native ? 1 : 0);
    assert.equal(
      await p
        .locator('#editorial input[name=topic]')
        .evaluateAll((els) => els.some((x) => x.value.includes('Local plan'))),
      true,
    );
    if (native) {
      assert.equal(await p.locator('#clips pre').first().textContent(), clip.text);
      await p.locator('#clips summary').first().click();
      await p.click('#clips button');
      await p.waitForURL(origin + '/clip-remove');
      assert.equal(await p.locator('#clips details').count(), 0);
      if (web) {
        await p.goto(origin + '/');
        const state = await p.evaluate(() =>
          JSON.parse(document.querySelector('#workspace-data').textContent),
        );
        assert.deepEqual(state.posts[0].planDays, [day]);
        await p.click(
          '.navitem[data-view=calendar],.navitem[data-page=calendar],.navitem:has-text("Calendar")',
        );
        assert.equal(await p.locator('.day[data-day="' + day + '"] i.draft').count(), 1);
      }
    }
    assert.ok(
      routes.every((u) =>
        ['/login', '/draft', '/plan-save', '/clip-save', '/clip-plan', '/clip-remove'].includes(u),
      ),
    );
    console.log('PASS', native ? 'inbox' : '1.5.1', web ? 'web session' : 'local', routes.join(' '));
  } finally {
    proc.kill();
    await ctx.close();
  }
}
(async () => {
  const browser = await chromium.launch({ executablePath });
  try {
    for (const [dir, native] of [
      [process.argv[2], false],
      [process.argv[3], true],
    ]) {
      if (dir) for (const web of [false, true]) await test(browser, dir, web, native);
    }
    assert.ok(process.argv[2], 'Supply the path to your Manager checkout');
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
