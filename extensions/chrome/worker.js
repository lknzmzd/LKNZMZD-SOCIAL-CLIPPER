'use strict';
importScripts('core.js', 'capture.js', 'manager.js');
chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });
  chrome.contextMenus.removeAll(() => {
    const documentUrlPatterns = ['http://*/*', 'https://*/*'];
    for (const [id, title, contexts] of [
      ['highlight', 'Clip selected text', ['selection']],
      ['link', 'Clip this link', ['link']],
      ['page', 'Clip this page', ['page']],
    ])
      chrome.contextMenus.create({ id, title, contexts, documentUrlPatterns });
  });
});
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (tab.incognito || info.editable) return;
  const clip =
    info.menuItemId === 'page'
      ? await currentClip(tab)
      : capture(
          tab,
          info.menuItemId === 'link' ? { linkUrl: info.linkUrl } : { selectionText: info.selectionText },
        );
  const id = crypto.randomUUID();
  await chrome.storage.session.set({ [id]: clip });
  await chrome.tabs.create({ url: chrome.runtime.getURL('index.html?capture=' + id) });
});
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (
    sender.id !== chrome.runtime.id ||
    !sender.url?.startsWith(chrome.runtime.getURL('')) ||
    msg?.op !== 'manager'
  )
    return;
  contact(msg.origin, msg.job)
    .then(reply)
    .catch((e) => reply({ error: e.message }));
  return true;
});

// The website may open a view or stage one unsaved item for review.
// No Manager request and no persistent write can be made from this channel.
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (
    message?.op !== 'portal' ||
    sender.id !== chrome.runtime.id ||
    sender.frameId !== 0 ||
    !sender.tab ||
    sender.tab.incognito ||
    !sender.url
  )
    return;
  const origins = chrome.runtime
    .getManifest()
    .content_scripts[0].matches.map((pattern) => new URL(pattern).origin);
  if (!origins.includes(new URL(sender.url).origin) || sender.origin !== new URL(sender.url).origin) return;
  const open = async () => {
    const destination = message.destination;
    const pages = {
      library: '',
      new: '?new=1',
      manager: '?manager=1',
      calendar: '?view=Calendar',
      drafts: '?view=Drafts',
    };
    if (destination === 'check') return;
    let suffix = pages[destination];
    if (destination === 'review') {
      if (typeof message.payload !== 'string' || message.payload.length > 40000) throw Error();
      const data = JSON.parse(message.payload);
      const title = SC.line(data.title),
        text = SC.clean(data.text);
      if (!title || title.length > 180) throw Error();
      let item;
      if (data.kind === 'draft') {
        if (
          !text ||
          text.length > 3000 ||
          title.length > 150 ||
          !Object.hasOwn(SC.pillars, data.pillar) ||
          (data.day !== '' && !SC.validDay(data.day))
        )
          throw Error();
        item = { kind: 'draft', title, text, pillar: data.pillar, day: data.day };
      } else if (data.kind === 'clip') {
        if (data.url && !SC.url(data.url)) throw Error();
        item = SC.validate({ title, text, url: SC.url(data.url), type: data.type, note: '', kind: 'clip' });
      } else throw Error();
      const id = crypto.randomUUID();
      await chrome.storage.session.set({ [id]: item });
      suffix = '?review=' + id;
    } else if (!Object.hasOwn(pages, destination)) throw Error();
    await chrome.tabs.create({ url: chrome.runtime.getURL('index.html' + suffix) });
  };
  open().then(
    () => respond({ ok: true }),
    () => respond({ ok: false }),
  );
  return true;
});
