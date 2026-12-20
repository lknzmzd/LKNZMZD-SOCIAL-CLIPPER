'use strict';
const $ = (q) => document.querySelector(q);
for (const el of document.querySelectorAll('i[data-icon]')) {
  el.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[el.dataset.icon] || ''}</svg>`;
}
const install = $('#setup');
let tid;
function toast(message) {
  const el = $('#feedback');
  el.textContent = message;
  el.hidden = false;
  clearTimeout(tid);
  tid = setTimeout(() => (el.hidden = true), 4500);
}
function report() {
  const version = document.documentElement.dataset.clipperVersion;
  if (version) {
    $('#open-extension span').textContent = 'Extension library';
    $('#status').textContent = 'Detected · v' + version;
    $('#status').classList.add('yes');
    $('#calendar-label').textContent = 'Plan in the extension';
    $('#refresh').dataset.clipper = 'check';
  }
}
function setup() {
  if (location.hash === '#install' && !install.open) install.showModal();
}
install.onclose = () => {
  if (location.hash === '#install') history.replaceState(null, '', location.pathname + location.search);
};
window.addEventListener('hashchange', setup);
$('#close').onclick = () => install.close();
$('#reload').onclick = () => {
  history.replaceState(null, '', location.pathname);
  location.reload();
};
$('#copy-url').onclick = async (e) => {
  const b = e.currentTarget;
  try {
    await navigator.clipboard.writeText('chrome://extensions');
    b.textContent = 'Copied!';
  } catch {
    b.textContent = 'chrome://extensions';
    window.getSelection().selectAllChildren(b);
  }
};
$('#refresh').onclick = (e) => {
  if (!e.defaultPrevented) install.showModal();
};
document.addEventListener('clipper-ready', report);
document.addEventListener('clipper-result', (e) => {
  if (e.target.dataset.outcome !== 'opened') toast('Refresh this page to reconnect the extension.');
  else
    toast(e.target.dataset.clipper === 'check' ? 'The extension is responding.' : 'Opened in the extension.');
});
setup();
report();
