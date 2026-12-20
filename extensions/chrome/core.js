'use strict';
const SC = (() => {
  const types = { Article: 'Newspaper', Website: 'Globe', Highlight: 'Highlighter', Idea: 'Lightbulb' };
  const collections = ['Design', 'Technology', 'Productivity', 'Marketing'];
  const pillars = {
    learning: 'Engineering lessons & career development',
    engineering: 'Software engineering & reliability',
    ai: 'AI & human-machine interaction',
    robotics: 'Robotics & warehouse automation',
    project: 'Project milestone / demonstration',
  };
  const origins = ['https://social.lknzmzd.com', 'http://127.0.0.1:8765', 'http://127.0.0.1:8766'];
  const clean = (s) =>
    String(s ?? '')
      .replace(/\0/g, '')
      .replace(/\r\n?/g, '\n')
      .trim()
      .toWellFormed();
  const line = (s) => clean(s).replace(/\s+/g, ' ');
  const cut = (s, max) =>
    s.length > max
      ? s
          .slice(0, max - 1)
          .replace(/[\ud800-\udbff]$/, '')
          .trimEnd() + '…'
      : s;
  const esc = (s) =>
    String(s ?? '').replace(
      /[<>"'&]/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  function url(s) {
    try {
      const u = new URL(String(s));
      if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password || u.href.length > 2048)
        return '';
      u.hash = '';
      for (const k of [...u.searchParams.keys()]) {
        if (
          /^(utm_.+|fbclid|gclid|msclkid|mc_.+|ref_src|code|sig|key|auth|token|password|session.*|access_token|api_?key|signature|x-amz-.+)$/i.test(
            k,
          )
        )
          u.searchParams.delete(k);
      }
      return u.href;
    } catch {
      return '';
    }
  }
  function host(s) {
    return url(s) ? new URL(s).hostname.replace(/^www\./, '') : '';
  }
  function validate(c) {
    if (!Object.hasOwn(types, c.type) || !line(c.title) || c.title.length > 180)
      throw Error('Enter a title of up to 180 characters.');
    if (c.url && !url(c.url))
      throw Error('Use an HTTP or HTTPS link without login details, up to 2,048 characters.');
    if (['Website', 'Article'].includes(c.type) && !c.url) throw Error('Add the source URL.');
    if (c.type === 'Highlight' && !clean(c.text)) throw Error('Include the highlighted text.');
    if (c.text.length > 12000 || c.note.length > 1000) throw Error('Shorten the excerpt or note.');
    return c;
  }
  function dateKey(d = new Date()) {
    return [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, '0'),
      String(d.getDate()).padStart(2, '0'),
    ].join('-');
  }
  function at(d, n) {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);
  }
  const parseDay = (s) => new Date(s + 'T12:00:00');
  const validDay = (day) => /^20\d\d-\d\d-\d\d$/.test(day) && dateKey(parseDay(day)) === day;
  const join = (parts) => parts.filter(Boolean).join('\n\n');
  function generate(c, format = 'Takeaway', link = true) {
    const t = line(c.title),
      body = line(c.text);
    const sentences = body.match(/[^.!?。！？]+(?:[.!?。！？]+(?=\s|$)|$)/gu) || [body];
    const pieces = sentences.map(line).filter(Boolean);
    const lead = cut(pieces.slice(0, 2).join(' ') || body, 560);
    const cite = link ? url(c.url) : '';
    const title = lead.toLowerCase().startsWith(t.toLowerCase()) ? '' : t;
    let parts;
    if (format === 'Question') {
      parts = [
        c.type === 'Idea'
          ? 'What would it take to put this idea into practice?'
          : 'What would change if we took this seriously?',
        title,
        lead,
      ];
    } else if (format === 'Brief') {
      parts = [
        t,
        ...(pieces.length > 1
          ? [
              'A few points worth saving:',
              pieces
                .slice(0, 3)
                .map((s) => '• ' + cut(s, 220))
                .join('\n'),
            ]
          : [lead === t ? '' : lead]),
        'What would you add?',
      ];
    } else if (c.type === 'Highlight') {
      parts = [title, '“' + lead + '”', 'Which part of this matches your experience?'];
    } else {
      const hook = c.type === 'Idea' ? 'An idea to test' : 'Worth a closer look';
      parts = [
        title ? hook + ' — ' + title : hook,
        lead,
        c.type === 'Idea'
          ? 'How would you test it on a small scale?'
          : 'Where have you seen this work in practice?',
      ];
    }
    const room = 3000 - (cite ? cite.length + 2 : 0);
    return join([cut(join(parts), room), cite]);
  }
  function sourceText(c) {
    const header = '[Clip · ' + c.type + '] ' + line(c.title);
    const link = url(c.url);
    const limit = 3000 - header.length - (link ? link.length + 2 : 0) - 2;
    return join([header, cut(clean(c.text), limit), link]);
  }
  function same(a, b) {
    return (
      a.type === b.type &&
      (a.url || line(a.title)) === (b.url || line(b.title)) &&
      (['Article', 'Website'].includes(a.type) || line(a.text) === line(b.text))
    );
  }
  function topic(title) {
    return cut(line(title).replace(/[\p{C}\p{Z}]/gu, ' '), 150);
  }
  return {
    types,
    collections,
    pillars,
    origins,
    clean,
    line,
    cut,
    esc,
    url,
    host,
    validate,
    dateKey,
    parseDay,
    at,
    validDay,
    generate,
    sourceText,
    same,
    topic,
  };
})();
if (typeof module !== 'undefined') module.exports = SC;
