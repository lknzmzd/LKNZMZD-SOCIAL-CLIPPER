const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const SC = require('../extensions/chrome/core.js');
const clip = {
  type: 'Highlight',
  title: 'Testing design',
  text: 'Always start small. Test often. Share results.',
  url: 'https://example.com/',
  note: 'PRIVATE',
};

test('clean credentials and common trackers', () => {
  assert.equal(
    SC.url('https://example.org/a?id=2&token=x&utm_content=c#section'),
    'https://example.org/a?id=2',
  );
  for (const url of [
    'file:///tmp/test',
    'javascript:alert(1)',
    'data:text/html,test',
    'chrome://settings/',
    'https://me:password@example.org/',
    '',
  ])
    assert.equal(SC.url(url), '');
});
test('validates clip fields and distinguishes highlights on one URL', () => {
  assert.equal(SC.validate(clip), clip);
  assert.throws(() => SC.validate({ ...clip, text: '' }));
  assert.throws(() => SC.validate({ ...clip, type: 'Article', url: '' }));
  assert.equal(SC.same(clip, { ...clip, text: 'Another' }), false);
  assert.equal(SC.same(clip, { ...clip, title: 'Other' }), true);
  assert.equal(SC.same({ ...clip, type: 'Article' }, { ...clip, type: 'Article', text: 'New' }), true);
});
test('local writing uses no notes and respects link choice', () => {
  const formats = ['Takeaway', 'Question', 'Brief'];
  const texts = formats.map((f) => SC.generate(clip, f));
  assert.equal(new Set(texts).size, 3);
  for (const body of [...texts, SC.sourceText(clip)]) {
    assert.ok(body.includes('start small'));
    assert.ok(!body.includes('PRIVATE'));
    assert.ok(body.includes(clip.url));
  }
  assert.ok(!SC.generate(clip, 'Brief', false).includes(clip.url));
});
test('match Manager 3000 UTF-16 limit including supplementary code points', () => {
  const long = {
    ...clip,
    title: 'Ø'.repeat(180),
    url: 'https://example.org/' + 'X'.repeat(2000),
    text: '📎'.repeat(5000),
  };
  for (const str of [SC.sourceText(long), SC.generate(long), SC.generate(long, 'Brief')]) {
    assert.ok(str.length <= 3000 && str.isWellFormed());
    assert.ok(str.endsWith(long.url));
  }
});
test('calendar uses date-only keys across month boundaries', () => {
  assert.ok(SC.validDay('2028-02-29'));
  for (const s of ['2027-02-29', '2028-11-31', '2028-12-01T04:30:01', '1999-01-01', '<div>'])
    assert.ok(!SC.validDay(s));
  assert.equal(SC.dateKey(SC.at(SC.parseDay('2028-12-31'), 1)), '2029-01-01');
  assert.equal(SC.topic('Test\n🌅  again'), 'Test 🌅 again');
});
test('capture skips the Manager workspace and restricted pages', () => {
  const capture = vm.runInNewContext(fs.readFileSync('extensions/chrome/capture.js', 'utf8') + '\ncapture', {
    SC,
    URL,
  });
  for (const url of [...SC.origins, 'chrome://settings']) assert.equal(capture({ url }).type, 'Idea');
  assert.equal(capture({ url: clip.url }, { selectionText: 'sample' }).type, 'Highlight');
  assert.equal(capture({ url: clip.url }, { article: true }).type, 'Article');
  assert.equal(capture({ url: clip.url }, { linkUrl: 'https://example.org/' }).url, 'https://example.org/');
});
test('manifest permits only the two portal sites for the button bridge', () => {
  const m = require('../extensions/chrome/manifest.json');
  assert.equal(m.manifest_version, 3);
  assert.deepEqual(m.permissions.slice().sort(), ['activeTab', 'contextMenus', 'scripting', 'storage']);
  assert.equal(m.host_permissions, undefined);
  assert.equal(m.content_scripts.length,1);
  assert.deepEqual(m.content_scripts[0].matches,['https://lknzmzd-social-clipper.pages.dev/*','https://clipper.lknzmzd.com/*']);
  assert.deepEqual(m.content_scripts[0].js,['portal.js']);
  const script = fs.readFileSync('extensions/chrome/manager.js', 'utf8');
  assert.doesNotMatch(script, /['"]\/(publish|schedule|platform-send|login)['"],\s*\{/);
  for (const f of [
    ...Object.values(m.icons),
    m.background.service_worker,
    m.action.default_popup,
    m.options_ui.page,
  ])
    assert.ok(fs.existsSync('extensions/chrome/' + f));
});
