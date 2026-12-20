'use strict';
// This function runs only in the active tab after a toolbar click.
function readSelection() {
  if (document.activeElement?.matches('input,textarea,[contenteditable="true"]'))
    return { title: document.title };
  const get = (selector) => document.querySelector(selector)?.getAttribute('content') || '';
  const selection = String(window.getSelection() || '').trim();
  const article = document.querySelector('article');
  const text =
    selection ||
    get('meta[name=description]') ||
    get('meta[property="og:description"]') ||
    [...(article?.querySelectorAll('p') || [])]
      .slice(0, 3)
      .map((p) => p.innerText)
      .join('\n\n');
  return {
    title: get('meta[property="og:title"]') || document.title,
    selection: !!selection,
    article: !!article || get('meta[property="og:type"]') === 'article',
    text: text.slice(0, 12001),
  };
}
function capture(tab = {}, info = {}) {
  const u = SC.url(info.linkUrl || tab.url);
  if (!u || SC.origins.includes(new URL(u).origin)) return { type: 'Idea', title: '', text: '', url: '' };
  const isLink = !!info.linkUrl;
  return {
    url: u,
    title: SC.cut(SC.line(isLink ? SC.host(u) : info.title || tab.title || SC.host(u)), 180),
    type: isLink
      ? 'Website'
      : info.selection || info.selectionText
        ? 'Highlight'
        : info.article
          ? 'Article'
          : 'Website',
    text: SC.cut(SC.clean(info.selectionText || info.text), 12000),
  };
}
async function currentClip(tab) {
  try {
    if (!SC.url(tab.url) || SC.origins.includes(new URL(tab.url).origin)) return capture(tab);
    const [frame] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: readSelection });
    return capture(tab, frame?.result);
  } catch {
    return capture(tab);
  }
}
