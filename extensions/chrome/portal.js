// Isolated content script. Never reads the extension library or Manager account.
(() => {
  if (window !== top || !document.querySelector('meta[name="social-clipper"][content="portal-v1"]')) return;
  document.documentElement.dataset.clipperVersion = chrome.runtime.getManifest().version;
  document.dispatchEvent(new Event('clipper-ready'));
  document.addEventListener(
    'click',
    async (event) => {
      if (!event.isTrusted || event.button !== 0 || !navigator.userActivation.isActive) return;
      const button = event.target.closest('button[data-clipper],a[data-clipper]');
      if (!button) return;
      const destination = button.dataset.clipper;
      if (!['library', 'new', 'manager', 'calendar', 'drafts', 'review', 'check'].includes(destination))
        return;
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      let result = false;
      try {
        const payload = destination === 'review' ? button.dataset.item || '' : '';
        if (payload.length > 40000) throw Error();
        const answer = await chrome.runtime.sendMessage({ op: 'portal', destination, payload });
        result = answer?.ok === true;
      } catch {}
      button.dataset.outcome = result ? 'opened' : 'failed';
      button.dispatchEvent(new Event('clipper-result', { bubbles: true }));
    },
    true,
  );
})();
