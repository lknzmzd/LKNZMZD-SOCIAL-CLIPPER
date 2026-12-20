'use strict';
(async function () {
  const S = SC,
    { esc: e, types, host, dateKey, parseDay, at, cut, line, clean } = S;
  const demo = typeof examples === 'function';
  const web = document.body.classList.contains('portal');
  const extension = !web && !demo;
  const popup = document.body.classList.contains('popup');
  const $ = (q, root = document) => root.querySelector(q);
  const app = $('#app'),
    modal = $('#modal'),
    menu = $('#menu');
  const key = web ? 'lkn.web.v1' : 'lkn.clipper.v1';
  const empty = () => ({ clips: [], drafts: [], collections: [...S.collections], layout: 'grid' });
  const uid = () =>
    crypto.randomUUID?.() ||
    Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
  let fallback = null,
    volatile = false;
  async function read() {
    if (extension) return (await chrome.storage.local.get('library')).library || empty();
    if (volatile) return fallback;
    try {
      return JSON.parse(localStorage.getItem(key)) || null;
    } catch {
      volatile = true;
      return fallback;
    }
  }
  let db = (await read()) || (demo ? examples() : empty());
  async function save(next) {
    if (extension) await chrome.storage.local.set({ library: next });
    else {
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        volatile = true;
        fallback = next;
      }
    }
    db = next;
  }
  if (demo || web) await save(db);
  async function update(fn) {
    const task = async () => {
      const next = structuredClone((await read()) || db);
      fn(next);
      await save(next);
    };
    if (navigator.locks) await navigator.locks.request(key, task);
    else await task();
  }
  function put(items, item) {
    const i = items.findIndex((x) => x.id === item.id);
    if (i < 0) items.unshift(item);
    else items[i] = item;
  }
  let view = 'All clips',
    collection = '',
    filter = 'All',
    query = '',
    sort = 'Newest first',
    month = new Date(),
    selected = dateKey(),
    busy = false;
  let current = null,
    currentDraft = null,
    toastTimer;
  const icon = (name, size = 18) =>
    `<svg class="icon" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[name] || ''}</svg>`;
  const btn = (a, t, i = '', cls = '', extra = '') =>
    `<button type="button" class="btn ${cls}" data-act="${a}" ${extra}>${i ? icon(i, 16) : ''}${e(t)}</button>`;
  const sq = (a, t, i, cls = '', extra = '') =>
    `<button type="button" class="sq ${cls}" aria-label="${e(t)}" title="${e(t)}" data-act="${a}" ${extra}>${icon(i)}</button>`;
  const opts = (obj, value) =>
    Object.entries(obj)
      .map(([v, t]) => `<option value="${e(v)}" ${value === v ? 'selected' : ''}>${e(t)}</option>`)
      .join('');
  const logo = `<div class="brand"><img src="assets/icon48.png" width="37" height="37" alt=""><div>Social Clipper<small>LKNZMZD</small></div></div>`;
  const cid = (id) => `data-id="${e(id)}"`;
  const fmt = (d, options) => new Date(d).toLocaleDateString('en-US', options);
  const short = (d) => fmt(d, { month: 'short', day: 'numeric' });
  const when = (t) => {
    const min = Math.floor((Date.now() - t) / 60000);
    return min < 1
      ? 'Just now'
      : min < 60
        ? min + 'm ago'
        : min < 1440
          ? Math.floor(min / 60) + 'h ago'
          : min < 2880
            ? 'Yesterday'
            : short(t);
  };
  function notice(text, act = '', label = '') {
    const box = $('#toast');
    clearTimeout(toastTimer);
    box.innerHTML = `${e(text)}${act ? btn(act, label) : ''}`;
    box.hidden = false;
    toastTimer = setTimeout(() => (box.hidden = true), 4500);
  }
  function fail(err) {
    const out = modal.open ? $('#error', modal) : $('#error', app);
    if (out) {
      out.hidden = false;
      out.textContent = err.message || String(err);
    } else notice(err.message || String(err));
  }
  function close() {
    modal.close();
    menu.hidden = true;
  }
  function show(title, html, wide = false) {
    menu.hidden = true;
    modal.className = wide ? 'wide' : '';
    modal.innerHTML = `<header class="dialogbar"><h2 id="modalHeading">${e(title)}</h2>${sq('close', 'Close', 'X')}</header><div class="dialogbody">${html}<div role="alert" id="error" hidden></div></div>`;
    if (!modal.open) modal.showModal();
    modal.scrollTop = 0;
    $('input[autofocus]', modal)?.focus();
  }
  function fly(button, html) {
    const b = button.getBoundingClientRect();
    menu.innerHTML = html;
    menu.hidden = false;
    menu.style.left =
      Math.max(8, Math.min(innerWidth - menu.offsetWidth - 8, b.right - menu.offsetWidth)) + 'px';
    menu.style.top =
      (b.bottom + menu.offsetHeight + 10 > innerHeight
        ? Math.max(4, b.top - menu.offsetHeight - 4)
        : b.bottom + 4) + 'px';
    $('button', menu)?.focus({ preventScroll: true });
  }
  const color = (c) => 'color' + Math.max(0, db.collections.indexOf(c) % 6);
  const dot = (c) => `<i class="dot ${color(c)}"></i>`;
  const tag = (c) => (c ? `<span class="tag ${color(c)}">${e(c)}</span>` : '<span></span>');
  const link = (url, content, cls = '') =>
    `<a href="${e(url)}" class="${cls}" target="_blank" rel="noopener noreferrer">${content}${icon('ArrowUpRight', 14)}</a>`;
  const source = (c) => host(c.url) || (c.type === 'Highlight' ? 'Saved text' : 'Quick idea');
  function go(v = 'All clips', c = '') {
    view = v;
    collection = c;
    filter = 'All';
    query = '';
    document.body.classList.remove('drawer');
    close();
    render();
    scrollTo(0, 0);
  }
  function sidebar() {
    const tabs = [
      ['All clips', 'Layers', db.clips.length],
      ['Favorites', 'Star', db.clips.filter((c) => c.favorite).length],
      ['Drafts', 'FilePenLine', db.drafts.length],
      ['Calendar', 'CalendarDays', ''],
    ];
    const status = web
      ? volatile
        ? 'Temporary workspace'
        : 'Review in extension'
      : demo
        ? volatile
          ? 'Temporary demo'
          : 'Demo mode'
        : db.account
          ? 'Connected · ' + db.account.mode.toLowerCase()
          : 'Connect account';
    return `<aside><div class="sidehead">${logo}${sq('drawer', 'Close navigation', 'X', 'mobile')}</div>
    <nav><h3>Workspace</h3>${tabs.map(([v, i, count]) => `<button class="nav ${view === v ? 'on' : ''}" data-act="nav" data-view="${v}">${icon(i, 19)}${v}<small>${count}</small></button>`).join('')}
    <div class="group"><h3>Collections</h3>${sq('collection', 'New collection', 'Plus')}</div>
    ${db.collections.map((c, i) => `<button class="nav ${collection === c ? 'on' : ''}" data-act="group" data-index="${i}">${dot(c)}<span>${e(c)}</span><small>${db.clips.filter((x) => x.collection === c).length}</small></button>`).join('')}</nav>
    <div class="sidefoot">${web ? '<a class="nav" href="index.html">← Back to website</a>' : ''}<button class="nav" data-act="settings">${icon('Settings', 19)}Settings</button>
    <button class="manager" data-act="manager"><span class="managerlogo"><i></i><i></i><i></i></span><span>Social Manager<small class="${db.account ? 'connected' : ''}">${status}</small></span>${icon('ChevronRight', 16)}</button></div></aside><div class="scrim" data-act="drawer"></div>`;
  }
  function render() {
    if (popup) return;
    const cal = view === 'Calendar',
      drafts = view === 'Drafts';
    app.innerHTML = `${sidebar()}<main><header class="top">${sq('drawer', 'Navigation', 'Menu', 'mobile')}<h1>${e(collection || view)}</h1>
   ${cal ? '' : `<label class="search">${icon('Search', 18)}<input type="search" aria-label="Search" id="search" placeholder="Search ${drafts ? 'drafts' : 'clips'}..." value="${e(query)}"><kbd>/</kbd></label>`}
   ${btn(cal ? 'addDay' : drafts ? 'newDraft' : 'new', cal ? 'Plan post' : drafts ? 'New draft' : 'New clip', 'Plus', 'primary')}</header>
   <div id="body"></div></main>`;
    results();
  }
  function matches(c) {
    return (
      !query.trim() ||
      [c.title, c.text, c.url, c.note, c.collection, c.type]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase())
    );
  }
  function results() {
    if (popup) return;
    if (view === 'Calendar') {
      $('#body').innerHTML = calendar();
      return;
    }
    const draft = view === 'Drafts';
    const items = (draft ? db.drafts : db.clips)
      .filter(
        (c) =>
          matches(c) &&
          (!collection || c.collection === collection) &&
          (view !== 'Favorites' || c.favorite) &&
          (filter === 'All' || (draft ? (filter === 'Planned' ? !!c.day : !c.day) : c.type === filter)),
      )
      .sort((a, b) =>
        sort === 'Title A–Z'
          ? a.title.localeCompare(b.title)
          : (sort === 'Newest first' ? 1 : -1) * (b.created - a.created),
      );
    const options = draft
      ? { All: '', Unplanned: 'FilePenLine', Planned: 'CalendarDays' }
      : { All: '', ...types };
    const list = db.layout === 'list';
    $('#body').innerHTML = `<div class="controls"><div class="tabs">${Object.entries(options)
      .map(([t, i]) =>
        btn(
          'filter',
          t === 'All' || draft ? t : t === 'Highlight' ? 'Highlights' : t + 's',
          i,
          filter === t ? 'active' : '',
          `data-type="${t}" aria-pressed="${filter === t}"`,
        ),
      )
      .join('')}</div>
  <div class="display"><button class="btn sort" data-act="sort">${icon('ArrowUpDown', 15)}${sort}${icon('ChevronDown', 14)}</button><div class="switch">${sq('grid', 'Grid view', 'LayoutGrid', !list ? 'chosen' : '')}${sq('list', 'List view', 'List', list ? 'chosen' : '')}</div></div></div>
  ${items.length ? `<section class="cards ${list ? 'list' : ''}">${items.map(draft ? draftCard : card).join('')}</section>` : emptyState(draft)}`;
  }
  function emptyState(draft) {
    const filtering = query || filter !== 'All',
      fav = view === 'Favorites';
    const title = filtering
      ? 'No matches'
      : fav
        ? 'No favorites yet'
        : draft
          ? 'Write your first draft'
          : 'Save your first clip';
    return `<div class="empty">${icon(filtering ? 'Search' : fav ? 'Star' : draft ? 'FilePenLine' : 'Paperclip', 32)}<h2>${title}</h2><p>${filtering ? 'Try a different search or clear the filters.' : fav ? 'Select the star on a clip to keep it here.' : draft ? 'Start with an idea or generate a draft from a saved clip.' : 'Use the toolbar button on a page, right-click selected text or add an idea here.'}</p>${filtering ? btn('clear', 'Clear filters') : fav ? btn('home', 'All clips') : btn(draft ? 'newDraft' : 'new', draft ? 'New draft' : 'New clip', 'Plus', 'primary')}</div>`;
  }
  function sketch() {
    return `<svg class="sketch" aria-hidden="true" viewBox="0 0 340 145"><g fill="none" stroke="#382353" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round">
    <g transform="rotate(10 170 80)"><path fill="#ffe478" d="M157 97Q158 89 146 77C125 54 145 28 170 29S213 53 198 76Q187 86 184 97L158 98Z"/>
    <path d="M164 95Q161 65 155 63T161 70Q174 72 176 61T168 70Q180 73 185 63T177 69L175 97M157 102L184 99L158 108L183 105L162 114L180 112Q177 121 166 119"/>
    <path d="M124 68l-12-2M132 37l-11-8M155 20l-4-10M185 19l5-12M210 37l11-8M216 64l13 1"/></g>
    <path d="M58 103Q85 79 105 93C123 105 86 118 92 94Q96 77 126 86M116 78L128 86L118 92M239 88l4-11 4 11 11 4-11 4-4 11-4-11-11-4Z" stroke="#8661b8" stroke-width="2.2"/>
    <path d="M99 48h11M105 42v12M222 114h9m-4-4v8" stroke="#8661b8" stroke-width="2"/></g></svg>`;
  }
  function art(c) {
    if (c.type === 'Idea') return `<div class="sketchbg">${sketch()}</div>`;
    if (c.type === 'Highlight') {
      const text = cut(line(c.text), 83),
        words = text.split(' '),
        n = Math.max(1, Math.floor(words.length * 0.49));
      return `<div class="quote"><b>“</b><div>${e(words.slice(0, n).join(' '))} <mark>${e(words.slice(n).join(' '))}</mark></div></div>`;
    }
    let hash = 0;
    for (const ch of c.title) hash += ch.charCodeAt(0);
    const design = ['ridge', 'orbit', 'arch', 'waves'].includes(c.art)
      ? c.art
      : (c.type === 'Article' ? ['ridge', 'arch'] : ['orbit', 'waves'])[hash % 2];
    return `<div class="art ${design}"></div>`;
  }
  function card(c) {
    const id = cid(c.id);
    return `<article class="card" ${id}><div class="cover" data-act="details" ${id}>${art(c)}<span class="type">${icon(types[c.type], 14)}${c.type}</span>
  ${sq('fav', c.favorite ? 'Remove favorite' : 'Add favorite', 'Star', 'favorite ' + (c.favorite ? 'lit' : ''), id + ` aria-pressed="${!!c.favorite}"`)}</div>
  <div class="info"><button data-act="details" ${id} class="title">${e(c.title)}</button><div class="meta">${icon(c.url ? 'Globe' : c.type === 'Idea' ? 'Lightbulb' : 'Highlighter', 14)}<span>${e(source(c))}</span> <b>·</b> ${when(c.created)}${c.remote ? icon('CloudCheck', 15) : ''}</div></div>
  <footer>${tag(c.collection)}<div class="push"></div>${btn('generate', 'Draft', 'Sparkles', 'make', id)}${sq('more', 'More actions', 'Ellipsis', '', id)}</footer></article>`;
  }
  function draftCard(d) {
    const id = cid(d.id);
    return `<article class="card draft" ${id}><div class="info"><div class="meta"><span class="linkedin">in</span> LinkedIn <b>·</b> ${when(d.created)}${d.remote ? icon('CloudCheck', 15) : ''}</div><button class="title" data-act="draft" ${id}>${e(d.title)}</button><p>${e(d.text)}</p></div><footer>${btn('draft', d.day ? short(parseDay(d.day)) : 'Plan date', 'CalendarDays', 'make', id)}<div class="push"></div>${sq('copy', 'Copy draft', 'Copy', '', id)}${sq('draft', 'Edit draft', 'Pencil', '', id)}${sq('trashDraft', 'Delete draft', 'Trash2', '', id)}</footer></article>`;
  }
  function calendar() {
    const first = new Date(month.getFullYear(), month.getMonth(), 1),
      offset = (first.getDay() + 6) % 7;
    const count =
      Math.ceil((offset + new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()) / 7) * 7;
    const dayPosts = (k) => db.drafts.filter((d) => d.day === k);
    return `<section class="calendar">
    <div class="month"><h2>${fmt(first, { month: 'long', year: 'numeric' })}</h2><div class="push"></div>${btn('today', 'Today')}${sq('prev', 'Previous month', 'ChevronLeft')}${sq('next', 'Next month', 'ChevronRight')}</div>
    <div class="dates">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => '<strong>' + d + '</strong>').join('')}
    ${Array.from({ length: count }, (_, i) => {
      const d = at(first, i - offset),
        k = dateKey(d),
        plans = dayPosts(k);
      return `<button type="button" class="day ${first.getMonth() !== d.getMonth() ? 'outside' : ''} ${k === selected ? 'selected' : ''} ${k === dateKey() ? 'today' : ''}" data-day="${k}" data-act="chooseDay" aria-label="${k}, ${plans.length} planned"><b>${d.getDate()}</b>${plans.map((p) => `<span>${e(p.title)}</span>`).join('')}</button>`;
    }).join('')}</div></section>
    <div class="agenda"><h2>${fmt(parseDay(selected), { weekday: 'long', month: 'long', day: 'numeric' })}</h2>${btn('addDay', 'Add draft', 'Plus')}</div>
    ${
      dayPosts(selected)
        .map((d) => btn('draft', d.title, 'FilePenLine', 'postrow', cid(d.id)))
        .join('') || '<p class="muted">No drafts planned for this day.</p>'
    }
    <p class="muted">Editorial plans only. Publishing requires approval inside Social Manager.</p>`;
  }
  const defaultGroup = () => collection || '';
  function editor(c) {
    current = c || { type: 'Idea', title: '', text: '', url: '', note: '' };
    const item = current;
    const html = `<form id="clipForm">
    <div class="pair"><label>Type<select name="type">${opts(Object.fromEntries(Object.keys(types).map((k) => [k, k])), item.type)}</select></label>
    <label>Collection<select name="collection"><option value="">Unsorted</option>${db.collections.map((k) => `<option ${(item.collection ?? defaultGroup()) === k ? 'selected' : ''}>${e(k)}</option>`).join('')}</select></label></div>
    <label>Title<input autofocus required maxlength="180" name="title" placeholder="Give this clip a title" value="${e(item.title)}"></label>
    <label class="source" ${item.type === 'Idea' ? 'hidden' : ''}>Source URL<input type="url" name="url" ${item.type === 'Idea' ? 'disabled' : ''} placeholder="https://…" value="${e(item.url)}"></label>
    <label><span id="textLabel">${excerptLabel(item.type)}</span><textarea rows="${popup ? 4 : 5}" maxlength="12000" name="text" placeholder="Save the important part…">${e(item.text)}</textarea></label>
    <details ${item.note ? 'open' : ''}><summary>Private note</summary><textarea name="note" rows="2" maxlength="1000" placeholder="Only kept in this browser">${e(item.note || '')}</textarea></details>
    <div class="actions">${btn('saveDraftFromClip', 'Save & draft', 'Sparkles')}<button class="btn primary" type="submit">${icon('Check', 16)}${item.id ? 'Save changes' : 'Save clip'}</button></div>
    ${db.account || item.kind === 'clip' ? btn('saveToManager', 'Save & review for Social Manager', 'Send', 'full') : ''}
  </form>`;
    if (popup) {
      app.innerHTML = `<div class="popuphead">${logo}${sq('library', 'Open library', 'SquareArrowOutUpRight')}</div>${html}<div id="error" role="alert" hidden></div><div class="popupbottom">${btn('library', 'Clip library', 'Layers')}${btn('openManager', db.account ? 'Social Manager' : 'Connect Manager', 'Cloud')}</div>`;
    } else show(item.id ? 'Edit clip' : 'New clip', html);
  }
  function excerptLabel(type) {
    return type === 'Idea' ? 'Idea' : type === 'Highlight' ? 'Highlighted text' : 'Excerpt';
  }
  function launch(action) {
    chrome.tabs.create({ url: chrome.runtime.getURL('index.html' + (action ? '?' + action : '')) });
    window.close();
  }
  async function saveClip(after) {
    const form = $('#clipForm');
    if (!form.reportValidity()) return;
    const fields = Object.fromEntries(new FormData(form));
    if (fields.type === 'Idea') fields.url = '';
    const c = S.validate({
      ...current,
      ...fields,
      title: line(fields.title),
      text: clean(fields.text),
      url: clean(fields.url),
      note: clean(fields.note),
      id: current.id || uid(),
      created: current.created || Date.now(),
    });
    c.url = S.url(c.url);
    if (current.id) delete c.remote;
    let duplicate;
    await update((s) => {
      duplicate = s.clips.find((other) => c.id !== other.id && S.same(c, other));
      if (!duplicate) put(s.clips, c);
    });
    if (duplicate) {
      if (after || current.id)
        throw Error('Already saved as “' + duplicate.title + '”. Open it from the library.');
      if (popup) {
        app.innerHTML = `<h2>Already saved</h2><p>${e(duplicate.title)}</p>${btn('library', 'Open library', 'Layers')}`;
        return;
      }
      details(duplicate);
      notice('This clip is already in your library.');
      return;
    }
    current = c;
    if (popup) {
      if (after) return launch(after + '=' + c.id);
      app.innerHTML = `<div class="popuphead">${logo}</div><div class="saved">${icon('CircleCheck', 40)}<h2>Clip saved</h2><p>${e(c.title)}</p>${btn('toDraft', 'Generate draft', 'Sparkles', 'primary full')}${btn('toSend', 'Send to Social Manager', 'Send', 'full')}${btn('library', 'Open library', 'Layers', 'full')}</div>`;
      return;
    }
    close();
    render();
    if (after === 'draft') draftEditor(null, c);
    else if (after === 'send') sendReview(c);
    else notice('Clip saved', 'last', 'View');
  }
  function details(c) {
    current = c;
    show(
      c.type,
      `<div class="detail"><h2>${e(c.title)}</h2><div class="meta">${tag(c.collection)} ${when(c.created)}</div>
  ${c.url ? link(S.url(c.url), e(c.url)) : ''}${c.text ? `<p>${e(c.text)}</p>` : ''}${c.note ? `<div class="hint">Private note<br>${e(c.note)}</div>` : ''}
  ${remoteInfo(c)}
  <div class="actions">${sq('edit', 'Edit clip', 'Pencil', '', cid(c.id))}${sq('trash', 'Delete clip', 'Trash2', '', cid(c.id))}<div class="push"></div>${btn('sendClip', 'Manager', 'Send', '', cid(c.id))}${btn('generate', 'Generate draft', 'Sparkles', 'primary', cid(c.id))}</div></div>`,
    );
  }
  function remoteInfo(item) {
    if (!item.remote) return '';
    const r = item.remote;
    return `<div class="hint">${icon('CloudCheck', 15)} ${link(r.origin + r.path, e(r.ref))} · ${e(r.mode)}${r.day ? ' · ' + e(r.day) : ''}</div>`;
  }
  function draftEditor(d, c, day = '') {
    currentDraft = d || {
      title: c?.title || '',
      text: c ? S.generate(c) : '',
      format: 'Takeaway',
      link: true,
      pillar: 'learning',
      day,
      clipId: c?.id || '',
    };
    current = c || db.clips.find((c) => c.id === d?.clipId);
    const x = currentDraft;
    const generator = current
      ? `<div class="hint sourcehint">${icon(types[current.type], 16)} <span>${e(current.title)}</span></div>
    <div class="format"><select aria-label="Draft format" id="format">${opts({ Takeaway: 'Takeaway', Question: 'Question', Brief: 'Brief' }, x.format)}</select>
    ${current.url ? `<label class="check"><input type="checkbox" id="link" ${x.link ? 'checked' : ''}> Source link</label>` : ''}
    ${btn('regenerate', 'Generate', 'Sparkles')}</div>`
      : '';
    show(
      d ? 'Edit draft' : 'New draft',
      `<form id="draftForm">${generator}
  <label>Working title<input name="title" maxlength="150" value="${e(cut(x.title, 150))}" placeholder="Shown on your calendar" required></label>
  <label><span class="textbar"><span class="linkedin">in</span> LinkedIn draft <span class="push"></span><small id="counter">${x.text.length} / 3000</small></span><textarea name="text" maxlength="3000" rows="8" required placeholder="Write your post…">${e(x.text)}</textarea></label>
  <div class="pair"><label>Plan date <input type="date" name="day" min="${x.day && x.day < dateKey() ? x.day : dateKey()}" max="2099-12-31" value="${e(x.day)}"></label>
  <label>Editorial category<select name="pillar">${opts(S.pillars, x.pillar)}</select></label></div>
  <div class="muted">Planning a date never publishes a post. Review generated text before sending.</div>
  ${remoteInfo(x)}
  <div class="actions">${sq('copyNow', 'Copy post', 'Copy')}${sq('download', 'Export Manager draft JSON', 'Download')}<span class="push"></span>
  ${btn('sendDraft', 'Send to Manager', 'Send')}<button type="submit" class="btn primary">${icon('Check', 16)}Save draft</button></div></form>`,
      true,
    );
  }
  async function saveDraft(send) {
    const form = $('#draftForm');
    if (!form.reportValidity()) return;
    const fields = Object.fromEntries(new FormData(form));
    const d = {
      ...currentDraft,
      ...fields,
      id: currentDraft.id || uid(),
      created: currentDraft.created || Date.now(),
      text: clean(fields.text),
      title: line(fields.title),
      link: $('#link')?.checked ?? true,
      format: $('#format')?.value || 'Takeaway',
    };
    if (!d.title || !d.text || d.text.length > 3000)
      throw Error('Enter a title and 1–3,000 characters for your post.');
    if (d.day && !S.validDay(d.day)) throw Error('Choose a valid date.');
    if (
      d.text !== currentDraft.text ||
      d.day !== currentDraft.day ||
      d.title !== currentDraft.title ||
      d.pillar !== currentDraft.pillar
    )
      delete d.remote;
    await update((s) => {
      if (d.day && s.drafts.some((x) => x.day === d.day && x.id !== d.id))
        throw Error('You already have a draft planned that day. Choose another date.');
      put(s.drafts, d);
    });
    currentDraft = d;
    if (d.day) {
      selected = d.day;
      month = parseDay(d.day);
    }
    go(d.day ? 'Calendar' : 'Drafts');
    if (send) sendReview(d, true);
    else notice(d.day ? 'Draft added to your calendar' : 'Draft saved', 'lastDraft', 'View');
  }
  function plan() {
    if (selected < dateKey()) {
      selected = dateKey();
      month = parseDay(selected);
      results();
      notice('Choose today or a future date.');
      return;
    }
    const existing = db.drafts.find((x) => x.day === selected);
    if (existing) {
      draftEditor(existing);
      return;
    }
    show(
      'Plan for ' + short(parseDay(selected)),
      `<p>Choose an unplanned draft or start a new one.</p>
    ${db.drafts
      .filter((d) => !d.day)
      .map((d) => btn('planDraft', d.title, 'FilePenLine', 'postrow', cid(d.id)))
      .join('')}
    ${btn('planNew', 'New draft', 'Plus', 'primary full')}`,
    );
  }
  function exportJson(data, name) {
    const path = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = path;
    a.download = name + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(path), 3000);
  }
  function download() {
    const content = clean($('#draftForm').elements.text.value);
    if (!content || content.length > 3000) throw Error('Check the draft length.');
    exportJson({ content }, 'social-draft-' + Date.now());
  }
  async function copy(text, node) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      (modal.open ? modal : document.body).append(area);
      area.select();
      const ok = document.execCommand('copy');
      area.remove();
      if (!ok) throw Error('Select your post text and copy it manually.');
    }
    node.innerHTML = icon('Check', 17);
    if (!modal.open) notice('Draft copied');
  }

  let pending = null,
    reviewAccount = null;
  function settings() {
    show(
      'Settings',
      `<h4>Social Manager</h4><p>${web ? 'The web workspace and extension have separate libraries. Send a selected item to the extension for review.' : demo ? 'Demo mode keeps all changes in this browser.' : db.account ? e(db.account.name) + ' · ' + e(db.account.mode) : 'Connect a destination for clips, drafts and editorial dates.'}</p>
  ${btn('manager', 'Social Manager', 'Cloud')}<hr><h4>Local library</h4><p>${db.clips.length} clips and ${db.drafts.length} drafts in this browser. Private notes stay here and are included in your JSON export.</p>
  ${btn('backup', 'Export library', 'Download')}${demo ? btn('reset', 'Reset demo', 'RotateCcw') : ''}<hr>
  <h4>Shortcuts</h4><p>Use / to search, N for a new clip and Esc to close a dialog. ${demo || web ? 'Install the extension to clip the active page.' : 'Press Alt + Shift + S to clip the active tab when that shortcut is available.'}</p>
  <small>Social Clipper 1.1.0 · LKNZMZD</small>`,
    );
  }
  function webTransfer(continuation) {
    const ready = !!document.documentElement.dataset.clipperVersion;
    const [item, draft] = continuation || [];
    const data = !item
      ? null
      : draft
        ? { kind: 'draft', title: item.title, text: item.text, pillar: item.pillar, day: item.day }
        : { kind: 'clip', title: item.title, type: item.type, url: item.url, text: item.text };
    const prompt = ready
      ? item
        ? 'Open this item in the extension to review it. Your private notes stay in this workspace. Confirm the final transfer there.'
        : 'Open the extension to choose your Manager account. Sign in only on the Social Manager site.'
      : 'Install the extension and refresh this page to connect. Your web work stays saved in this browser.';
    show(
      'Social Manager',
      `<p>${prompt}</p>${item ? `<div class="sendtext">${e([item.title, item.text, item.url, item.day].filter(Boolean).join('\n\n'))}</div>` : ''}
      <div class="actions"><a class="btn" target="_blank" rel="noopener noreferrer" href="https://social.lknzmzd.com/">Open Manager</a>
      ${ready ? `<button class="btn primary" type="button" data-clipper="${item ? 'review' : 'manager'}" data-item="${e(JSON.stringify(data))}">${item ? 'Review in extension' : 'Connect Manager'}</button>` : '<a class="btn primary" href="index.html#install">Get extension</a>'}</div><p id="transfer-status" role="status"></p>`,
    );
  }
  document.addEventListener('clipper-result', (event) => {
    const out = $('#transfer-status');
    if (out)
      out.textContent =
        event.target.dataset.outcome === 'opened'
          ? 'Continue in the extension tab. Nothing was published.'
          : 'Could not open the extension. Refresh this page and try again.';
  });
  function manager(continuation = null) {
    pending = continuation;
    if (web) return webTransfer(continuation);
    if (demo) {
      show(
        'Social Manager',
        `<div class="hint">Offline demo</div><p>This preview saves clips, drafts and dates in your browser. The Chrome extension connects to your signed-in Manager.</p>
    <p>${continuation ? 'Your work is already saved locally. ' : ''}Open a draft and use the download button to export a Social Manager inbox file.</p>
    ${btn('close', 'Got it', 'Check', 'primary')}`,
      );
      return;
    }
    const a = db.account;
    show(
      'Social Manager',
      `${continuation ? '<p>Saved locally. Connect to review what will be sent.</p>' : ''}
    ${a ? `<div class="hint">${e(a.name)} · ${e(a.mode)} · ${a.native ? 'Clip inbox' : 'Reference drafts'}<br>${link(a.origin, e(a.origin))}</div>` : ''}
    <label>Destination<select id="origin">${opts(Object.fromEntries(S.origins.map((u) => [u, u])), a?.origin)}</select></label>
    <p>Sign in on the Manager page first. Checking opens a temporary tab and reads your account name, mode and available features. Your sign-in details stay in that tab.</p>
    <div class="muted">Chrome grants host access across ports. Clipper uses only the exact destination above. Saving to Manager always needs your confirmation.</div>
    <div class="actions">${a ? btn('disconnect', 'Disconnect', '', 'danger') : ''}<div class="push"></div>${btn('openSite', 'Open site', 'ExternalLink')}${btn('connect', a ? 'Reconnect' : 'Connect', 'Cloud', 'primary')}</div>`,
    );
  }
  async function request(origin, job) {
    const res = await chrome.runtime.sendMessage({ op: 'manager', origin, job });
    if (!res || res.error) throw Error(res?.error || 'Manager did not respond.');
    return res;
  }
  async function connect() {
    const origin = $('#origin').value;
    const pattern = accessPattern(origin);
    if (!(await chrome.permissions.request({ origins: [pattern] })))
      throw Error('Permission was declined. Your clips are still local.');
    const info = await request(origin, { kind: 'check' });
    await update((s) => (s.account = { ...info, origin }));
    render();
    if (pending) sendReview(...pending);
    else manager();
  }
  async function disconnect() {
    const origins = [...new Set(S.origins.map(accessPattern))];
    await chrome.permissions.remove({ origins });
    await update((s) => delete s.account);
    close();
    render();
    notice('Disconnected. Local data kept.');
  }
  function sendReview(item, draft = false) {
    pending = [item, draft];
    if (!extension || !db.account) return manager(pending);
    const a = db.account;
    reviewAccount = { ...a };
    const native = !draft && a.native;
    const content = draft
      ? item.text
      : native
        ? [item.title, item.text, item.url].filter(Boolean).join('\n\n')
        : S.sourceText(item);
    const linked = item.day && draft;
    show(
      'Send to Social Manager',
      `<div class="hint">${e(a.name)} · ${e(a.mode)}<br>${e(a.origin)}</div>
   <h4>${draft ? 'LinkedIn draft' : native ? 'Clip inbox' : 'Reference draft'}</h4>
   <div class="sendtext">${e(content)}</div>
   ${linked ? `<p>Also add “${e(S.topic(item.title))}” for ${e(item.day)} under ${e(S.pillars[item.pillar])}. The draft and date are saved separately.</p>` : ''}
   ${!native && !draft ? '<p>This Manager version stores clips as labeled drafts. Long excerpts are shortened as shown.</p>' : ''}
   ${item.remote ? '<p>A version was sent earlier. Sending again leaves existing records in Manager.</p>' : ''}
   <div class="muted">Only the information shown is sent. No private notes or publishing instructions are included.</div>
   <div class="actions">${btn('close', 'Cancel')}${btn('confirmSend', linked ? 'Send draft & date' : draft ? 'Send draft' : 'Send clip', 'Send', 'primary')}</div>`,
    );
  }
  async function send() {
    const [item, draft] = pending,
      a = reviewAccount;
    if (!a || JSON.stringify(a) !== JSON.stringify(db.account))
      throw Error('Destination changed. Reopen this preview.');
    const job = draft
      ? { kind: 'draft', day: item.day, content: item.text, topic: item.title, pillar: item.pillar }
      : {
          kind: 'clip',
          clip: { title: item.title, url: item.url, type: item.type, text: item.text },
          content: S.sourceText(item),
        };
    const result = await request(a.origin, { ...job, account: a });
    const remote = { ...result, mode: a.mode, origin: a.origin };
    await update((s) => {
      const row = (draft ? s.drafts : s.clips).find((x) => x.id === item.id);
      if (
        row &&
        row.text === item.text &&
        row.title === item.title &&
        row.day === item.day &&
        row.url === item.url
      )
        row.remote = remote;
    });
    render();
    pending = null;
    show(
      'Saved in Social Manager',
      `<p>${e(result.ref)} · ${e(a.mode)}${result.day ? ' · Planned for ' + e(result.day) : ''}</p>
    <p>Nothing was published. Review the saved entry in Manager.</p>${link(a.origin + remote.path, 'Open in Social Manager', 'btn primary')}`,
    );
  }
  function trash(item, draft = false) {
    show(
      draft ? 'Delete draft?' : 'Delete clip?',
      `<p>Remove “${e(item.title)}” from this browser? Items already sent to Social Manager are unchanged.</p>
  <div class="actions">${btn('close', 'Cancel')}${btn(draft ? 'removeDraft' : 'remove', 'Delete', 'Trash2', 'danger', cid(item.id))}</div>`,
    );
  }
  function more(button, c) {
    const id = cid(c.id);
    fly(
      button,
      btn('edit', 'Edit clip', 'Pencil', '', id) +
        btn('generate', 'Generate draft', 'Sparkles', '', id) +
        btn('sendClip', 'Send to Manager', 'Send', '', id) +
        (c.url ? link(S.url(c.url), 'Open source', 'btn') : '') +
        btn('trash', 'Delete clip', 'Trash2', 'danger', id),
    );
  }
  async function action(b) {
    const { act, id, index, type } = b.dataset;
    const c = db.clips.find((x) => x.id === id),
      d = db.drafts.find((x) => x.id === id);
    if (act !== 'sort' && act !== 'more') menu.hidden = true;
    if (b.closest('#toast')) $('#toast').hidden = true;
    switch (act) {
      case 'nav':
        return go(b.dataset.view);
      case 'group':
        return go('Collection', db.collections[index]);
      case 'drawer':
        document.body.classList.toggle('drawer');
        return;
      case 'home':
        return go();
      case 'manager':
        return manager();
      case 'settings':
        return settings();
      case 'connect':
        return connect();
      case 'openSite':
        return chrome.tabs.create({ url: $('#origin').value + '/' });
      case 'disconnect':
        return disconnect();
      case 'confirmSend':
        return send();
      case 'backup':
        return exportJson(
          { clips: db.clips, drafts: db.drafts, collections: db.collections },
          'clip-library-' + dateKey(),
        );
      case 'reset':
        return show(
          'Reset this demo?',
          `<p>Replace your local demo changes with the original samples?</p><div class="actions">${btn('close', 'Cancel')}${btn('doReset', 'Reset demo', '', 'danger')}</div>`,
        );
      case 'doReset':
        if (demo) {
          await save(examples());
          go();
        }
        return;
      case 'openManager':
        return launch('manager=1');
      case 'library':
        return launch();
      case 'toDraft':
        return launch('draft=' + current.id);
      case 'toSend':
        return launch('send=' + current.id);
      case 'collection':
        return show(
          'New collection',
          `<form id="collectionForm"><label>Name<input name="name" maxlength="32" required autofocus placeholder="e.g. Research"></label><div class="actions">${btn('close', 'Cancel')}<button class="btn primary" type="submit">Create collection</button></div></form>`,
        );
      case 'clear':
        filter = 'All';
        query = '';
        return render();
      case 'filter':
        filter = type;
        return results();
      case 'sort':
        return fly(
          b,
          ['Newest first', 'Oldest first', 'Title A–Z']
            .map((t) => btn('order', t, t === sort ? 'Check' : '', '', `data-type="${t}"`))
            .join(''),
        );
      case 'order':
        sort = type;
        return results();
      case 'grid':
      case 'list':
        await update((s) => (s.layout = act));
        return results();
      case 'new':
        return editor();
      case 'edit':
        return editor(c);
      case 'last':
        return details(current);
      case 'lastDraft':
        return draftEditor(currentDraft);
      case 'details':
        return details(c);
      case 'more':
        return more(b, c);
      case 'fav':
        await update((s) => {
          const x = s.clips.find((y) => y.id === id);
          if (x) x.favorite = !x.favorite;
        });
        return render();
      case 'saveDraftFromClip':
        return saveClip('draft');
      case 'saveToManager':
        return saveClip('send');
      case 'sendClip':
        return sendReview(c);
      case 'generate':
        return draftEditor(null, c);
      case 'newDraft':
        return draftEditor();
      case 'draft':
        return draftEditor(d);
      case 'copy':
        return copy(d.text, b);
      case 'copyNow':
        return copy($('#draftForm').elements.text.value, b);
      case 'download':
        return download();
      case 'regenerate': {
        const text = $('#draftForm').elements.text;
        const next = S.generate(current, $('#format').value, $('#link')?.checked ?? true);
        if (
          text.value !== next &&
          text.value !== S.generate(current, currentDraft.format, currentDraft.link) &&
          !confirm('Replace the current draft text?')
        )
          return;
        text.value = next;
        text.dispatchEvent(new Event('input', { bubbles: true }));
        return;
      }
      case 'sendDraft':
        return saveDraft(true);
      case 'trash':
        return trash(c);
      case 'trashDraft':
        return trash(d, true);
      case 'removeDraft':
      case 'remove': {
        const k = act === 'remove' ? 'clips' : 'drafts';
        await update((s) => (s[k] = s[k].filter((x) => x.id !== id)));
        close();
        render();
        notice('Removed from this browser');
        return;
      }
      case 'today':
        month = new Date();
        selected = dateKey();
        return results();
      case 'next':
      case 'prev':
        month = new Date(month.getFullYear(), month.getMonth() + (act === 'next' ? 1 : -1), 1);
        selected = dateKey(month);
        return results();
      case 'chooseDay':
        selected = b.dataset.day;
        return results();
      case 'addDay':
        return plan();
      case 'planNew':
        return draftEditor(null, null, selected);
      case 'planDraft':
        return draftEditor({ ...d, day: selected, remote: undefined });
      case 'close':
        return close();
    }
  }
  async function run(fn, node) {
    if (busy) return;
    busy = true;
    const error = $('#error');
    if (error) error.hidden = true;
    if (node) node.disabled = true;
    const delay = setTimeout(() => document.body.classList.add('waiting'), 350);
    try {
      await fn();
    } catch (err) {
      fail(err);
    } finally {
      clearTimeout(delay);
      document.body.classList.remove('waiting');
      if (node) node.disabled = false;
      busy = false;
    }
  }
  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-act]');
    if (!menu.contains(ev.target) && !['sort', 'more'].includes(b?.dataset.act)) menu.hidden = true;
    if (b) run(() => action(b), b);
  });
  document.addEventListener('submit', (ev) => {
    ev.preventDefault();
    run(async () => {
      const f = ev.target;
      if (f.id === 'clipForm') return saveClip();
      if (f.id === 'draftForm') return saveDraft(false);
      if (f.id === 'collectionForm') {
        const name = line(f.elements.namedItem('name').value);
        if (!name) throw Error('Enter a collection name.');
        await update((s) => {
          if (s.collections.some((c) => c.toLowerCase() === name.toLowerCase()))
            throw Error('That collection exists.');
          s.collections.push(name);
        });
        go('Collection', name);
      }
    }, ev.submitter);
  });
  document.addEventListener('input', (ev) => {
    const el = ev.target;
    if (el.id === 'search') {
      query = el.value;
      results();
    }
    if (el.name === 'type') {
      $('.source').hidden = el.value === 'Idea';
      $('#clipForm').elements.url.disabled = el.value === 'Idea';
      $('#textLabel').textContent = excerptLabel(el.value);
    }
    if (el.name === 'text' && $('#counter')) $('#counter').textContent = el.value.length + ' / 3000';
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') {
      menu.hidden = true;
      document.body.classList.remove('drawer');
    }
    if (
      modal.open ||
      popup ||
      ev.target.matches('input,textarea,select') ||
      ev.metaKey ||
      ev.altKey ||
      ev.ctrlKey
    )
      return;
    if (ev.key === '/') {
      ev.preventDefault();
      $('#search')?.focus();
    }
    if (ev.key.toLowerCase() === 'n') {
      ev.preventDefault();
      editor();
    }
  });
  modal.addEventListener('cancel', (ev) => {
    if (busy) ev.preventDefault();
  });
  window.addEventListener('scroll', () => (menu.hidden = true));
  if (extension) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (!busy && area === 'local' && changes.library) {
        db = changes.library.newValue || empty();
        if (!popup) render();
      }
    });
  }
  if (popup) {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    editor(tab && !tab.incognito ? await currentClip(tab) : null);
  } else {
    render();
    const args = new URLSearchParams(location.search);
    if (!demo) {
      if (['Calendar', 'Drafts', 'Favorites'].includes(args.get('view'))) go(args.get('view'));
      if (args.has('new')) editor();
      if (web && args.has('manager')) manager();
      if (web && volatile) notice('Temporary workspace. Export before closing.');
    }
    if (extension) {
      if (args.has('review')) {
        const key = args.get('review');
        const record = (await chrome.storage.session.get(key))[key];
        await chrome.storage.session.remove(key);
        if (record?.kind === 'draft')
          draftEditor({ title: record.title, text: record.text, day: record.day, pillar: record.pillar });
        else if (record?.kind === 'clip') editor(record);
        else notice('Open the item again from the website.');
      }
      if (args.size) history.replaceState(null, '', location.pathname);
      if (args.has('capture')) {
        const id = args.get('capture'),
          rec = (await chrome.storage.session.get(id))[id];
        await chrome.storage.session.remove(id);
        if (rec) editor(rec);
      }
      if (args.has('manager')) manager();
      const item = db.clips.find((c) => c.id === (args.get('draft') || args.get('send')));
      if (item) args.has('send') ? sendReview(item) : draftEditor(null, item);
    }
  }
})().catch((err) => {
  document.querySelector('#app').textContent = 'Unable to open Social Clipper. ' + err.message;
});
