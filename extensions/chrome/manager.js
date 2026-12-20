'use strict';
// This function runs in the isolated world on the Manager tab.
// Form tokens and session cookies stay there. Only fixed routes can be submitted.
function managerPage(origin, step, job) {
  if (
    location.origin === origin &&
    document.body?.textContent.trim() === 'Sign in required. Return to the dashboard.'
  ) {
    if (step === 'login') {
      location.assign('/');
      return { login: true };
    }
    // An extension-initiated navigation can omit a Strict cookie. A same-origin
    // GET in the Manager tab lets the browser attach a valid session normally.
    if (step === 'session') {
      const target = new URL(location.href);
      target.searchParams.set('month', new Date().toISOString().slice(0, 7));
      location.assign(target.href);
      return { refresh: true };
    }
    return { login: true, needsRoot: true };
  }
  if (location.origin !== origin || document.title !== 'LKNZMZD Social Manager') {
    if (location.origin === origin && document.querySelector('form[action="/login"]')) return { login: true };
    return { error: 'Manager did not return its dashboard. Verify the destination.' };
  }
  const doc = document;
  const name = doc.querySelector('aside .account strong')?.textContent?.trim();
  const mode = doc.querySelector('header .mode')?.textContent?.split(' — ')[0];
  const native = !!doc.querySelector('#clips[data-clipper="1"]');
  const status = doc.querySelector('main > [role=status]')?.textContent || '';
  const base = doc.querySelector('#composer form[action="/draft"] input[name="csrf"]');
  if (!base?.value || !name || !['DRY RUN', 'LIVE'].includes(mode))
    return { error: 'Open a compatible Social Manager console first.' };
  if (
    job.account &&
    (job.account.name !== name || job.account.mode !== mode || job.account.native !== native)
  )
    return { error: 'Manager account, mode or features changed. Reconnect to review the destination.' };
  const day = job.day;
  const form = [...doc.querySelectorAll('#editorial form[action="/plan-save"]')].find(
    (f) => f.elements.day?.value === day,
  );
  if (step === 'check' || step === 'session') return { name, mode, native };
  if (!job.account) return { error: 'Connect Social Manager first.' };
  function submit(path, values) {
    const data = new URLSearchParams({ csrf: base.value, ...values });
    if (data.toString().length > 64000) return { error: 'Shorten the clip before sending.' };
    const post = doc.createElement('form');
    post.method = 'post';
    post.action = origin + path;
    for (const [key, value] of data) {
      const input = doc.createElement('input');
      input.type = 'hidden';
      input.name = key;
      input.value = value;
      post.append(input);
    }
    doc.body.append(post);
    post.submit();
    return { submitted: path };
  }
  if (step === 'send' || step === 'plan') {
    if (location.pathname !== '/') return { error: 'Unexpected Manager page.' };
    if (day) {
      if (!form?.elements.topic) return { error: 'Editorial day unavailable.' };
      if (form.elements.topic.value) return { error: 'That day already has a topic. Choose a free day.' };
    }
    if (step === 'plan') {
      if (!day || !/^Draft #\d+ · .+/.test(job.topic)) return { error: 'Invalid topic.' };
      return submit(native ? '/clip-plan' : '/plan-save', { day, pillar: job.pillar, topic: job.topic });
    }
    if (job.kind === 'clip' && native) {
      return submit('/clip-save', {
        kind: job.clip.type,
        title: job.clip.title,
        source: job.clip.url,
        excerpt: job.clip.text,
      });
    }
    if (!['clip', 'draft'].includes(job.kind) || !job.content?.trim() || job.content.length > 3000)
      return { error: 'Check the draft text.' };
    return submit('/draft', { content: job.content });
  }
  if (step === 'verifyPlan') {
    if (!status.startsWith('Editorial topic saved.') || form?.elements.topic.value !== job.topic)
      return { error: 'Check the editorial planner before trying again.' };
    return { verified: true };
  }
  if (step !== 'verify') return { error: 'Unknown action.' };
  if (job.kind === 'clip' && native) {
    const id = status.match(/^Clip #(\d+) saved/)?.[1];
    return id
      ? { ref: 'Clip #' + id, path: '/?view=all#clips' }
      : { error: 'Check the clip inbox before retrying.' };
  }
  const id = status.match(/^Draft #(\d+) saved or already exists\./)?.[1];
  const card = id && doc.getElementById('post-' + id);
  if (!card || card.querySelector('pre')?.textContent !== job.content.trim())
    return { error: 'Draft unconfirmed. Verify it in Manager.' };
  if (!card.querySelector('.status.draft'))
    return {
      error:
        'The same text already exists as post #' + id + ' outside the draft queue. Review it in Manager.',
    };
  return { ref: 'Draft #' + id, path: '/?view=all#post-' + id };
}
function accessPattern(origin) {
  if (!SC.origins.includes(origin)) throw Error('Unknown Manager destination.');
  return new URL(origin).protocol + '//' + new URL(origin).hostname + '/*';
}
// Work only in a dedicated tab so a composing session is never navigated away.
async function contact(origin, job) {
  if (!(await chrome.permissions.contains({ origins: [accessPattern(origin)] })))
    throw Error('Allow access in Manager settings.');
  const day = job.day;
  if (day && (!SC.validDay(day) || job.kind !== 'draft' || !Object.hasOwn(SC.pillars, job.pillar)))
    throw Error('Check the editorial date and category.');
  const week = '/?view=all' + (day ? '&week=' + day : '');
  const tab = await chrome.tabs.create({ url: origin + week, active: false });
  let keep = false,
    partial = '',
    pending = false;
  async function wait(path, month = false) {
    for (let i = 0; i < 100; i++) {
      await new Promise((r) => setTimeout(r, 120));
      const t = await chrome.tabs.get(tab.id);
      if (t.status === 'complete' && t.url) {
        const u = new URL(t.url);
        if (u.origin !== origin) {
          keep = true;
          throw Error('Manager redirected. Open the dashboard and sign in first.');
        }
        if (u.pathname === path && (!month || u.searchParams.has('month'))) return;
      }
    }
    throw Error('Manager timed out.');
  }
  async function step(action, data = job) {
    const [frame] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: managerPage,
      args: [origin, action, data],
    });
    const result = frame?.result;
    if (result?.login) {
      keep = true;
      if (result.needsRoot)
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: managerPage,
          args: [origin, 'login', {}],
        });
      await chrome.tabs.update(tab.id, { active: true });
      throw Error('Sign in on the Manager tab, then reconnect.');
    }
    if (!result || result.error) throw Error(result?.error || 'No response from Manager.');
    return result;
  }
  try {
    await wait('/');
    if (origin.startsWith('https:')) {
      const session = await step('session', {});
      if (session.refresh) await wait('/', true);
    }
    if (job.kind === 'check') return await step('check');
    pending = true;
    const sent = await step('send');
    await wait(sent.submitted);
    const saved = await step('verify');
    pending = false;
    if (!day) return saved;
    partial = saved.ref + ' is in Manager. ';
    await chrome.tabs.update(tab.id, { url: origin + week });
    await wait('/');
    if (origin.startsWith('https:') && (await step('session', {})).refresh) await wait('/', true);
    const plan = { ...job, topic: saved.ref + ' · ' + SC.topic(job.topic) };
    pending = true;
    const issued = await step('plan', plan);
    await wait(issued.submitted);
    await step('verifyPlan', plan);
    pending = false;
    return { ...saved, day, path: week + '#editorial' };
  } catch (e) {
    throw Error(
      partial + (e.message || 'Manager unavailable.') + (pending ? ' Check Manager before retrying.' : ''),
    );
  } finally {
    const t = await chrome.tabs.get(tab.id).catch(() => null);
    if (!keep && t && !t.active && t.url?.startsWith(origin + '/'))
      await chrome.tabs.remove(tab.id).catch(() => {});
  }
}
