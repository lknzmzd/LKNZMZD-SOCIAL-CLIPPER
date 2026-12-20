const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const SC = require('../extensions/chrome/core.js');
const manifest = require('../extensions/chrome/manifest.json');

function adapter() {
  const calls = [],
    session = {},
    tabs = [];
  const chrome = {
    runtime: {
      getManifest: () => manifest,
      id: 'sample',
      getURL: (path) => 'chrome-extension://sample/' + path,
      onInstalled: { addListener: () => {} },
      onMessage: { addListener: (fn) => calls.push(fn) },
    },
    contextMenus: { onClicked: { addListener: () => {} } },
    storage: { session: { set: async (rec) => Object.assign(session, rec) } },
    tabs: { create: async (details) => tabs.push(details) },
  };
  vm.runInNewContext(fs.readFileSync('extensions/chrome/worker.js', 'utf8'), {
    importScripts() {},
    chrome,
    SC,
    URL,
    crypto,
  });
  const send = (destination, item = {}, host = 'https://lknzmzd-social-clipper.pages.dev', frameId = 0) =>
    new Promise((resolve) => {
      const result = calls.at(-1)(
        { op: 'portal', destination, payload: JSON.stringify(item) },
        { id: 'sample', url: host + '/workspace', origin: host, tab: {}, frameId },
        resolve,
      );
      if (!result) resolve(false);
    });
  return { send, session, tabs };
}
test('website navigation is limited to extension screens', async () => {
  const { send, tabs } = adapter();
  assert.ok((await send('check')).ok);
  for (const act of ['connect', 'send', 'publish', 'schedule', 'remove', '__proto__'])
    assert.ok(!(await send(act)).ok);
  assert.equal(await send('manager', {}, 'https://example.org'), false);
  assert.equal(await send('manager', {}, 'https://clipper.lknzmzd.com', 1), false);
  assert.equal(tabs.length, 0);
  assert.ok((await send('manager')).ok);
  assert.equal(tabs[0].url, 'chrome-extension://sample/index.html?manager=1');
});
test('review opens one temporary item and excludes hidden data', async () => {
  const { send, session, tabs } = adapter();
  const draft = {
    kind: 'draft',
    day: '2030-07-14',
    pillar: 'learning',
    title: 'Testing',
    text: 'Write a post',
  };
  assert.ok((await send('review', { ...draft, note: 'secret', account: 'irrelevant' })).ok);
  assert.deepEqual(JSON.parse(JSON.stringify(Object.values(session)[0])), draft);
  assert.equal(tabs.length, 1);
  assert.ok(!tabs[0].url.includes('Testing'));
  assert.ok(!(await send('review', { ...draft, day: '2030-02-31' })).ok);
  assert.ok(!(await send('review', { ...draft, text: 'a'.repeat(3001) })).ok);
  assert.ok(
    !(await send('review', { ...draft, kind: 'clip', type: 'Website', url: 'javascript:void(0)' })).ok,
  );
  assert.ok(
    (
      await send('review', {
        kind: 'clip',
        title: 'sample',
        type: 'Website',
        url: 'https://example.org/?token=xxx',
        text: 'body',
        note: 'never',
      })
    ).ok,
  );
  assert.equal(Object.values(session)[1].url, 'https://example.org/');
  assert.equal(Object.values(session)[1].note, '');
});
