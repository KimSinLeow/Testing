(() => {
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const KEY = 'halo.tickets.v2';
const STATUSES = ['With BA', 'Sent back', 'Ready for developer', 'In progress', 'Done'];
const DEV_SEES = ['Ready for developer', 'In progress', 'Done'];
const TYPE_LABEL = { enhancement: 'Enhancement', issue: 'Issue' };

const ico = {
  ring: '<svg width="22" height="22" viewBox="0 0 22 22" fill="none"><circle cx="11" cy="11" r="8" stroke="currentColor" stroke-width="2"/><circle cx="11" cy="11" r="2.6" fill="currentColor"/></svg>',
  mark: '<svg width="16" height="16" viewBox="0 0 22 22" fill="none"><circle cx="11" cy="11" r="8" stroke="currentColor" stroke-width="2.4"/><circle cx="11" cy="11" r="2.8" fill="currentColor"/></svg>',
  chev: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3.5 10.5 8 6 12.5"/></svg>',
  back: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3.5 5.5 8l4.5 4.5"/></svg>',
  clip: '<svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M16.5 9.5 10 16a4 4 0 0 1-5.7-5.7l7-7a2.7 2.7 0 0 1 3.8 3.8l-7 7a1.3 1.3 0 0 1-1.9-1.9l6.3-6.3"/></svg>',
  up: '<svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M10 16V4M4.5 9.5 10 4l5.5 5.5"/></svg>'
};

/* ---------- storage ---------- */
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } };
const save = t => { try { localStorage.setItem(KEY, JSON.stringify(t)); } catch {} };
function titleFrom(t) {
  let s = (t || '').trim().split(/(?<=[.!?])\s|\n/)[0].replace(/^(hi|hello)[,!. ]+/i, '').replace(/^(i|we)\s+(would like|want|need|'d like)\s+(to\s+)?(be able to\s+)?/i, '').replace(/^(please\s+)/i, '');
  s = cap(s.replace(/[.!?]+$/, ''));
  return s.length > 90 ? s.slice(0, 87).trimEnd() + '...' : s || 'Untitled request';
}
function seed() {
  const mk = (type, sysId, first, answers, themes, hrs, status, extra) => {
    const sys = SYSTEMS[sysId], brief = Object.assign({ summary: first, _themes: themes }, answers), msgs = [];
    msgs.push({ role: 'aimee', text: Aimee.opener(type, sys) }, { role: 'user', text: first });
    Aimee.fieldsFor(type, brief).filter(f => f.key !== 'summary').forEach(f => {
      const q = Aimee.questionFor(type, f.key, sys);
      msgs.push({ role: 'aimee', text: q.text }, { role: 'user', text: brief[f.key] });
    });
    msgs.push({ role: 'aimee', text: 'That is everything I need. I have written the requirement up as a draft. Check it says what you mean, then send it to the BA team.' });
    const title = titleFrom(first);
    return Object.assign({ id: '', type, systemId: sysId, title, brief, draft: Aimee.makeDraft(type, sys, brief, title), messages: msgs, files: [], status, at: Date.now() - hrs * 3600e3, requester: 'Alex Morgan', notes: [] }, extra || {});
  };
  const t = [
    mk('enhancement', 'orion', 'I need to bulk reassign cases when a fee earner leaves. Right now we do them one by one.', { area: 'Cases', users: 'Operations', current: 'Manually, one case at a time', outcome: 'Select several cases and move them to another user in one action', impact: 'Hours lost each week', volume: '10 to 100', urgency: 'This month', criteria: 'I can reassign a whole leaver\'s caseload in one step' }, ['bulk'], 3, 'With BA'),
    mk('issue', 'portal', 'Clients cannot download their signed documents. The button spins and nothing happens.', { area: 'Documents', steps: 'Every time', scope: 'Everyone', expected: 'The PDF should download', workaround: 'No, I am stuck', errortext: 'No message shown', urgency: 'Blocking work now', criteria: 'A client can download a signed PDF' }, ['broken'], 20, 'Ready for developer', { files: ['download-spinner.png'] }),
    mk('enhancement', 'tcms', 'Add an approval step before a record is marked complete.', { area: 'Workflow', users: 'Compliance', current: 'Approval by email', outcome: 'A named approver must sign off before completion', impact: 'Compliance or audit risk', roles: 'Managers only', urgency: 'This quarter', criteria: 'A record cannot be completed without an approver\'s sign-off' }, ['permission'], 70, 'In progress'),
    mk('issue', 'aiq', 'AIQ answers cite documents that were archived last year.', { area: 'Sources', steps: 'Sometimes', scope: 'My team', expected: 'Only current documents should be cited', workaround: 'Yes, I am using one', urgency: 'This week', criteria: 'Archived documents are never cited' }, [], 140, 'Sent back', { notes: [{ at: Date.now() - 30 * 3600e3, who: 'BA', text: 'Which documents were cited? Please send two examples.' }] })
  ];
  t.sort((a, b) => a.at - b.at).forEach((x, i) => x.id = 'HAL-' + (2037 + i)); t.reverse();
  return t;
}
let tickets = load() || (save(seed()), load());

/* ---------- state ---------- */
let S = fresh();
function fresh() { return { type: null, systemId: null, messages: [], brief: {}, asking: null, busy: false, done: false, thinking: null, pendingFiles: [], files: [], title: '', draft: null, draftSig: '', briefOpen: false }; }
const sysName = () => SYSTEMS[S.systemId].name;
const fields = () => Aimee.fieldsFor(S.type, S.brief);
const filled = () => fields().filter(f => S.brief[f.key]).length;

/* ---------- shell + router ---------- */
const app = $('#app');
function shell(inner, active) {
  app.innerHTML = `<header class="top"><a class="brand" href="#/" aria-label="Halo home">${ico.ring}Halo</a>
  <div class="top-r"><nav class="seg" aria-label="View"><button data-nav="#/" ${active === 'raise' ? 'aria-current="page"' : ''}>Raise a request</button><button data-nav="#/desk" ${active === 'desk' ? 'aria-current="page"' : ''}>Team desk</button></nav><div class="me" title="Alex Morgan (demo user)">AM</div></div></header>${inner}`;
}
document.addEventListener('click', e => { const n = e.target.closest('[data-nav]'); if (n) location.hash = n.dataset.nav; });
window.addEventListener('hashchange', route);
function route() {
  routeInner();
  const m = document.querySelector('h1.display, h1.mid, h1.doc-title, .chat h1');
  if (m && !document.querySelector('.chat')) { m.setAttribute('tabindex', '-1'); m.focus({ preventScroll: true }); }
}
function routeInner() {
  const h = location.hash.replace(/^#/, '') || '/';
  const [, a, b] = h.split('/');
  if (!a) return viewType();
  if (a === 'system') return S.type ? viewSystem() : go('/');
  if (a === 'chat') return S.type && S.systemId ? viewChat() : go('/');
  if (a === 'review') return S.done || filled() > 1 ? viewReview() : go('/');
  if (a === 'sent') return viewSent(b);
  if (a === 'desk') return b ? viewTicket(b) : viewDesk();
  go('/');
}
const go = p => { location.hash = '#' + p; };

/* ---------- 1. choose type ---------- */
function viewType() {
  const draft = S.systemId && S.messages.some(m => m.role === 'user');
  if (!draft) S = fresh();
  shell(`<main class="page">${draft ? `<div class="resume"><span>You have an unfinished request for ${esc(sysName())}.</span><button class="btn primary sm" id="rs1">Continue it</button><button class="btn sm" id="rs2">Discard</button></div>` : ''}<h1 class="display">What do you need from the tech team?</h1>
  <p class="lede">Tell Aimee what is going on in your own words. Aimee asks the developers' questions for them, so nothing bounces back to you later.</p>
  <div class="rows">
    <button class="row" data-type="enhancement"><span class="t">Request an enhancement</span><span class="d">Something should work differently, or be added.</span><span class="go">${ico.chev}</span></button>
    <button class="row" data-type="issue"><span class="t">Report an issue</span><span class="d">Something is broken or behaving wrongly.</span><span class="go">${ico.chev}</span></button>
  </div></main>`, 'raise');
  document.querySelectorAll('[data-type]').forEach(b => b.onclick = () => { if (draft && !confirm('Starting a new request discards your unfinished one. Continue?')) return; if (draft) S = fresh(); S.type = b.dataset.type; go('/system'); });
  if (draft) { $('#rs1').onclick = () => go('/chat'); $('#rs2').onclick = () => { S = fresh(); viewType(); }; }
}

/* ---------- 2. choose system ---------- */
function viewSystem() {
  const issue = S.type === 'issue';
  shell(`<main class="page"><button class="back" data-nav="#/">${ico.back}Back</button>
  <div class="trail"><b class="${issue ? 'tag-issue' : ''}">${TYPE_LABEL[S.type]}</b></div>
  <h1 class="mid" style="margin-top:14px">Which system is it about?</h1>
  <div class="rows" style="margin-top:44px">${Object.values(SYSTEMS).map(s => `<button class="row sm" data-sys="${s.id}"><span class="t">${esc(s.name)}</span><span class="d">${s.id === 'other' ? 'Not listed, or not sure which one.' : 'Handled by the ' + esc(s.team) + '.'}</span><span class="go">${ico.chev}</span></button>`).join('')}</div></main>`, 'raise');
  document.querySelectorAll('[data-sys]').forEach(b => b.onclick = () => {
    S.systemId = b.dataset.sys; S.messages = [{ role: 'aimee', text: Aimee.opener(S.type, SYSTEMS[S.systemId]) }]; go('/chat');
  });
}

/* ---------- 3. chat ---------- */
function viewChat() {
  const issue = S.type === 'issue';
  shell(`<main class="chat"><h1 class="sr">${esc(TYPE_LABEL[S.type])} for ${esc(sysName())}</h1><div id="sr" class="sr" role="status" aria-live="polite"></div><section class="chat-main" aria-label="Conversation with Aimee">
    <div class="chat-bar"><div style="display:flex;gap:18px;align-items:center"><button class="back" id="cb">${ico.back}Change<span class="xs-hide">&nbsp;system</span></button><div class="trail"><b class="${issue ? 'tag-issue' : ''}">${TYPE_LABEL[S.type]}</b><span>/</span><b>${esc(sysName())}</b></div></div><button class="briefbtn" id="bb"></button></div>
    <div class="log" id="log"><div class="log-in" id="login"></div></div>
    <div class="compose-wrap"><div class="pending" id="pend"></div><form class="compose" id="cf"><button type="button" class="ib" id="att" aria-label="Attach a screenshot or file">${ico.clip}</button><input type="file" id="fi" hidden multiple><textarea id="ta" rows="1" aria-label="Your message"></textarea><button class="ib send" id="sd" aria-label="Send" disabled>${ico.up}</button></form></div>
  </section><aside class="brief" id="brief" aria-label="Brief for the developer"></aside></main>`, 'raise');
  $('#cb').onclick = () => { if (S.messages.some(m => m.role === 'user') && !confirm('Changing the system starts a new conversation. Your answers so far will be lost. Continue?')) return; go('/system'); };
  document.onkeydown = e => {
    if (e.key === 'Escape' && S.briefOpen) { S.briefOpen = false; $('#brief')?.classList.remove('open'); $('#bb')?.focus(); return; }
    if (/^[1-9]$/.test(e.key) && !e.target.closest('input,textarea,select,[contenteditable]') && !e.metaKey && !e.ctrlKey && !e.altKey) { const o = document.querySelectorAll('.opts .opt[data-opt]')[+e.key - 1]; if (o) o.click(); }
  };
  $('#bb').setAttribute('aria-expanded', 'false');
  $('#bb').onclick = () => { S.briefOpen = !S.briefOpen; $('#brief').classList.toggle('open', S.briefOpen); $('#bb').setAttribute('aria-expanded', S.briefOpen); };
  const ta = $('#ta'), sd = $('#sd');
  const sync = () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 160) + 'px'; sd.disabled = S.busy || !(ta.value.trim()); };
  ta.addEventListener('input', sync);
  ta.addEventListener('keydown', e => { if (e.key !== 'Enter' || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return; e.preventDefault(); if (e.isComposing || e.keyCode === 229 || e.repeat) return; $('#cf').requestSubmit(); });
  $('#cf').onsubmit = e => { e.preventDefault(); const v = ta.value.trim(); if (!v || S.busy) return; ta.value = ''; sync(); send(v); };
  $('#att').onclick = () => $('#fi').click();
  $('#fi').onchange = e => { [...e.target.files].forEach(f => S.pendingFiles.push(f.name)); e.target.value = ''; paintPending(); };
  paintLog(); paintBrief(); paintComposer(); ta.focus();
}
function paintPending() {
  const p = $('#pend'); if (!p) return;
  p.innerHTML = S.pendingFiles.map((f, i) => `<span class="file">${esc(f)}<button type="button" data-rm="${i}" aria-label="Remove ${esc(f)}">×</button></span>`).join('');
  p.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { S.pendingFiles.splice(+b.dataset.rm, 1); paintPending(); });
}
function paintComposer() {
  const ta = $('#ta'); if (!ta) return;
  const last = S.messages[S.messages.length - 1];
  ta.disabled = S.busy;
  ta.placeholder = S.done ? 'Add anything else' : S.messages.length <= 1 ? (S.type === 'issue' ? 'Describe what went wrong' : 'Describe what you would like') : (last && last.ask ? 'Or reply here' : 'Type your answer');
}
function optionsHTML(m) {
  const rows = (m.options || []).map((o, i) => `<button class="opt" data-opt="${esc(o)}"><span class="n" aria-hidden="true">${i + 1}</span><span>${esc(o)}</span></button>`).join('');
  const own = `<div class="opt own"><span class="n" aria-hidden="true"></span><input id="ownin" type="text" autocomplete="off" placeholder="${esc(m.placeholder || 'Type your own answer')}" aria-label="${esc(m.placeholder || 'Type your own answer')}"><button class="ownsend" id="ownsend" aria-label="Send answer" hidden>${ico.up}</button></div>`;
  return `<div class="opts" role="group" aria-label="Suggested answers">${rows}${own}</div>`;
}
function paintLog() {
  const box = $('#login'); if (!box) return;
  const lastIdx = S.messages.length - 1;
  box.innerHTML = S.messages.map((m, i) => {
    const files = (m.files || []).map(f => `<span class="file">${esc(f)}</span>`).join('');
    if (m.role === 'user') return `<div class="m user ${m.fresh ? 'fresh' : ''}"><div class="txt">${esc(m.text)}</div>${files ? `<div class="files">${files}</div>` : ''}</div>`;
    let extra = '';
    if (i === lastIdx && !S.busy) {
      if (m.ask) extra += optionsHTML(m);
      if (m.cta) extra += `<div class="chips"><button class="chip cta" data-cta>${esc(m.cta)}</button></div>`;
    }
    return `<div class="m aimee ${m.fresh ? 'fresh' : ''}"><div class="who">${ico.mark}Aimee</div><div class="txt">${esc(m.text)}</div>${extra}</div>`;
  }).join('') + (S.thinking ? `<div class="m aimee"><div class="think"><span class="ring"></span><span>${esc(S.thinking)}</span></div></div>` : '');
  S.messages.forEach(m => m.fresh = false);
  box.querySelectorAll('[data-opt]').forEach(b => b.onclick = () => send(b.dataset.opt, true));
  box.querySelectorAll('[data-cta]').forEach(b => b.onclick = () => go('/review'));
  const oi = $('#ownin');
  if (oi) {
    const os = $('#ownsend'), fire = () => { const v = oi.value.trim(); if (v) send(v); };
    oi.addEventListener('input', () => { os.hidden = !oi.value.trim(); });
    oi.addEventListener('keydown', e => { if (e.key !== 'Enter') return; e.preventDefault(); if (e.isComposing || e.keyCode === 229 || e.repeat) return; fire(); });
    os.onclick = fire;
  }
  const lg = $('#log'); lg.scrollTop = lg.scrollHeight;
  const sr = $('#sr'); if (sr) { const la = [...S.messages].reverse().find(m => m.role === 'aimee'); sr.textContent = S.thinking ? 'Aimee is working: ' + S.thinking : (la ? 'Aimee: ' + la.text + ((la.options || []).length ? '. Suggested answers: ' + la.options.join(', ') : '') : ''); }
}
function paintBrief(flash = []) {
  const b = $('#brief'); if (!b) return;
  const sc = fields(), n = filled();
  b.innerHTML = `<button class="sheet-close" id="bc">Close</button><h2>Brief for the developer</h2><div class="prog"><i style="width:${n / sc.length * 100}%"></i></div><div class="prog-t">${n} of ${sc.length} captured</div>
  <div class="fl">${sc.map(f => { const v = S.brief[f.key]; return `<div class="f ${v ? '' : 'empty'} ${flash.includes(f.key) ? 'flash' : ''}"><div class="k">${esc(f.label)}</div><div class="v">${v ? esc(v) : 'Not captured yet'}</div></div>`; }).join('')}
  ${S.brief.extra ? `<div class="f"><div class="k">Extra detail</div><div class="v">${esc(S.brief.extra)}</div></div>` : ''}</div>`;
  const bb = $('#bb'); if (bb) bb.textContent = `Brief ${n}/${sc.length}`;
  const bc = $('#bc'); if (bc) bc.onclick = () => { S.briefOpen = false; b.classList.remove('open'); $('#bb').setAttribute('aria-expanded', 'false'); $('#bb').focus(); };
}
async function send(text, viaChip) {
  if (S.busy) return;
  if (text === 'Try again' && S.retry) { const r = S.retry; S.retry = null; S.messages.pop(); S.messages.pop(); return send(r.text, r.viaChip); }
  const files = S.pendingFiles.slice(); S.pendingFiles = []; S.files.push(...files); paintPending();
  S.messages.push({ role: 'user', text, files, fresh: true });
  S.busy = true; S.thinking = 'Reading what you wrote'; paintLog(); paintComposer();
  const wasDone = S.done;
  let res;
  try {
    res = await Aimee.respond({ type: S.type, systemId: S.systemId, messages: S.messages.slice(0, -1), brief: S.brief, asking: S.asking, text, viaChip: !!viaChip, done: S.done });
  } catch (err) {
    S.busy = false; S.thinking = null;
    S.messages.push({ role: 'aimee', text: 'I could not reach Aimee just now. Your answer is saved. Try again when you are ready.', options: ['Try again'], ask: true, fresh: true }); S.retry = { text, viaChip };
    paintLog(); paintComposer(); return;
  }
  for (const st of (res.stages || [])) { S.thinking = st; paintLog(); await sleep(900); }
  const keys = Object.keys(res.briefPatch || {}).filter(k => k !== '_themes');
  Object.assign(S.brief, res.briefPatch || {});
  S.asking = res.asking; S.done = !!res.done || wasDone;
  S.busy = false; S.thinking = null;
  S.messages.push({ role: 'aimee', text: res.reply, options: res.options || [], placeholder: res.placeholder, ask: !!res.ask, cta: res.cta, fresh: true });
  paintLog(); paintBrief(keys); paintComposer();
  if (!viaChip && $('#ta') && !$('#ownin')) $('#ta').focus(); else if ($('#ownin') && !viaChip) $('#ownin').focus({ preventScroll: true });
}

/* ---------- shared: editable draft sections ---------- */
function draftHTML(sections, editable, editing) {
  return sections.map(s => `<div class="dr"><div class="k">${esc(s.h)}</div><div class="v">${editing === s.key ? `<textarea id="et" aria-label="${esc(s.h)}">${esc(s.body)}</textarea>` : esc(s.body)}</div>${editable ? (editing === s.key ? `<button class="ed" data-save="${s.key}" aria-label="Save ${esc(s.h)}">Save</button>` : `<button class="ed" data-edit="${s.key}" aria-label="Edit ${esc(s.h)}">Edit</button>`) : '<span></span>'}</div>`).join('');
}
function bindDraft(root, sections, editable, rerender) {
  if (!editable) return;
  root.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => { rerender(b.dataset.edit); const t = $('#et'); t && t.focus(); });
  root.querySelectorAll('[data-save]').forEach(b => b.onclick = () => { sections.find(s => s.key === b.dataset.save).body = $('#et').value.trim(); rerender(null); persistIfDesk(); });
}
let persistIfDesk = () => {};

/* ---------- 4. review the draft ---------- */
async function viewReview() {
  const sys = SYSTEMS[S.systemId], issue = S.type === 'issue';
  const sig = JSON.stringify(S.brief);
  if (!S.title) S.title = titleFrom(S.brief.summary);
  if (!S.draft || S.draftSig !== sig) {
    shell(`<main class="page"><div class="doc"><div class="think" style="margin-top:80px"><span class="ring"></span><span>Writing the requirement from your answers</span></div></div></main>`, 'raise');
    try { S.draft = await Aimee.draft({ type: S.type, systemId: S.systemId, brief: S.brief, messages: S.messages, title: S.title }); S.draftSig = sig; }
    catch { shell(`<main class="page"><div class="doc"><h1 class="mid">Could not write the draft</h1><p class="lede">Aimee did not respond. Your answers are saved.</p><div class="actions"><button class="btn primary" id="rt">Try again</button><button class="btn" id="rb0">Back to the conversation</button></div></div></main>`, 'raise'); $('#rt').onclick = () => viewReview(); $('#rb0').onclick = () => go('/chat'); return; }
    if (location.hash !== '#/review') return;
  }
  shell(`<main class="page"><div class="doc"><button class="back" id="rb">${ico.back}Back to the conversation</button>
  <h1 class="doc-title" id="tt" contenteditable="true" spellcheck="true" role="textbox" aria-label="Request title, editable" title="Click to edit the title">${esc(S.title)}</h1>
  <div class="doc-meta"><span class="${issue ? 'tag-issue' : ''}">${TYPE_LABEL[S.type]}</span><span>${esc(sys.name)}</span><span>Goes to the BA team first</span></div>
  <p class="note" style="margin-top:20px">This draft is written from your answers and nothing else. Check it says what you mean. Use Edit on any section to change it.</p>
  <div class="dl" id="dl"></div>
  ${S.files.length ? `<div class="dr"><div class="k">Attachments</div><div class="v">${S.files.map(esc).join(', ')}</div><span></span></div>` : ''}
  <p class="note">The BA team checks your draft before it goes to the ${esc(sys.team)}. They can also see your conversation with Aimee.</p>
  <div class="actions"><button class="btn primary" id="sendbtn">Confirm and send to the BA team</button><button class="btn" id="rb2">Keep talking to Aimee</button></div></div></main>`, 'raise');
  const dl = $('#dl');
  const paint = editing => { dl.innerHTML = draftHTML(S.draft.sections, true, editing); bindDraft(dl, S.draft.sections, true, paint); };
  paint(null);
  $('#tt').oninput = e => { S.title = e.target.textContent.trim(); S.draft.title = S.title; };
  $('#tt').onkeydown = e => { if (e.key === 'Enter') e.preventDefault(); };
  $('#rb').onclick = $('#rb2').onclick = () => go('/chat');
  $('#sendbtn').onclick = () => {
    if (S.sending) return; S.sending = true; $('#sendbtn').disabled = true; $('#sendbtn').textContent = 'Sending';
    const id = 'HAL-' + (Math.max(2040, ...tickets.map(t => +t.id.slice(4))) + 1);
    tickets.unshift({ id, type: S.type, systemId: S.systemId, title: S.title || titleFrom(S.brief.summary), brief: S.brief, draft: S.draft, messages: S.messages.map(m => ({ role: m.role, text: m.text, files: m.files })), files: S.files, status: 'With BA', at: Date.now(), requester: 'Alex Morgan', notes: [] });
    save(tickets); S = fresh(); go('/sent/' + id);
  };
}

/* ---------- 5. sent ---------- */
function viewSent(id) {
  const t = tickets.find(x => x.id === id); if (!t) return go('/');
  const sys = SYSTEMS[t.systemId];
  shell(`<main class="page"><div class="sent"><svg class="tick" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="28"/><path d="M21 33l8 8 14-17"/></svg>
  <h1 class="mid">Sent to the BA team</h1><div class="ref">Reference<b>${esc(t.id)}</b></div>
  <div class="next"><p>A BA checks your draft first. If something is unclear, they send it back to you with a question.</p><p>Once they approve it, it goes to the ${esc(sys.team)} with your draft, your answers and the full conversation.</p></div>
  <div class="actions"><button class="btn primary" data-nav="#/">Raise another request</button><button class="btn" data-nav="#/desk/${esc(t.id)}">See it on the team desk</button></div></div></main>`, 'raise');
}

/* ---------- desk ---------- */
let deskRole = 'ba', deskFilter = 'All', deskQ = '';
const ago = t => { const m = Math.round((Date.now() - t) / 6e4); if (m < 1) return 'Just now'; if (m < 60) return m + ' min ago'; const h = Math.round(m / 60); if (h < 24) return h + (h === 1 ? ' hour ago' : ' hours ago'); const d = Math.round(h / 24); return d + (d === 1 ? ' day ago' : ' days ago'); };
const slug = s => s.replace(/\s/g, '-');
const roleBar = () => `<div class="seg" role="group" aria-label="Viewing as" id="role"><button data-role="ba" ${deskRole === 'ba' ? 'aria-current="page"' : ''}>BA</button><button data-role="dev" ${deskRole === 'dev' ? 'aria-current="page"' : ''}>Developer</button></div>`;
const visible = () => tickets.filter(t => deskRole === 'ba' || DEV_SEES.includes(t.status));
function bindRole(after) { $('#role').onclick = e => { const b = e.target.closest('[data-role]'); if (!b) return; deskRole = b.dataset.role; deskFilter = 'All'; after(); }; }
function viewDesk() {
  const opts = deskRole === 'ba' ? STATUSES : DEV_SEES;
  shell(`<main class="page"><div class="desk-h"><div><h1 class="mid">Team desk</h1><p class="lede" style="margin-top:12px">${deskRole === 'ba' ? 'Check each draft, then approve it for the developer or send it back with a question.' : 'Approved requests arrive with the draft, the captured details and the conversation behind them.'}</p></div>${roleBar()}</div>
  <div class="tools"><input class="search" id="q" type="search" placeholder="Search requests" aria-label="Search requests" value="${esc(deskQ)}"><div class="fil" id="fil">${['All'].concat(opts).map(s => `<button aria-pressed="${s === deskFilter}" data-f="${s}">${s}</button>`).join('')}</div></div>
  <div class="tbl" id="tbl"></div><button class="reset" id="rs">Reset demo data</button></main>`, 'desk');
  bindRole(viewDesk);
  const paint = () => {
    const list = visible().filter(t => (deskFilter === 'All' || t.status === deskFilter) && (!deskQ || (t.title + t.id + SYSTEMS[t.systemId].name).toLowerCase().includes(deskQ.toLowerCase())));
    $('#tbl').innerHTML = `<div class="tr th"><span>Ref</span><span>Request</span><span>System</span><span>Type</span><span>Status</span><span>Open questions</span></div>` + (list.length ? list.map(t => {
      const open = (t.draft.sections.find(s => s.key === 'open') || { body: '' }).body, n = open.startsWith('None') ? 0 : open.split('\n').length;
      return `<button class="tr" data-id="${t.id}"><span class="muted">${t.id}</span><span class="ttl" title="${esc(t.title)}">${esc(t.title)}<span class="muted" style="font-weight:400;font-size:13px;display:block">${ago(t.at)}</span></span><span>${esc(SYSTEMS[t.systemId].name)}</span><span class="${t.type === 'issue' ? 'tag-issue' : ''}">${TYPE_LABEL[t.type]}</span><span><i class="dot ${slug(t.status)}"></i>${t.status}</span><span class="muted">${n ? n : 'None'}</span></button>`;
    }).join('') : `<div class="none">No requests match. Raise one from the first tab and it will land here.</div>`);
    document.querySelectorAll('[data-id]').forEach(b => b.onclick = () => go('/desk/' + b.dataset.id));
  };
  paint();
  $('#q').oninput = e => { deskQ = e.target.value; paint(); };
  $('#fil').onclick = e => { const b = e.target.closest('[data-f]'); if (!b) return; deskFilter = b.dataset.f; document.querySelectorAll('#fil button').forEach(x => x.setAttribute('aria-pressed', x.dataset.f === deskFilter)); paint(); };
  $('#rs').onclick = () => { save(seed()); tickets = load(); paint(); };
}
function viewTicket(id) {
  const t = tickets.find(x => x.id === id); if (!t) return go('/desk');
  if (deskRole === 'dev' && !DEV_SEES.includes(t.status)) deskRole = 'ba';
  const sys = SYSTEMS[t.systemId], ba = deskRole === 'ba', canAct = ba && (t.status === 'With BA' || t.status === 'Sent back');
  const rows = Aimee.fieldsFor(t.type, t.brief).map(f => ({ label: f.label, v: t.brief[f.key] })).concat(t.brief.extra ? [{ label: 'Extra detail', v: t.brief.extra }] : []);
  shell(`<main class="page"><button class="back" data-nav="#/desk">${ico.back}All requests</button>
  <div class="doc-meta" style="margin-bottom:8px"><span>${t.id}</span><span class="${t.type === 'issue' ? 'tag-issue' : ''}">${TYPE_LABEL[t.type]}</span><span>${esc(sys.name)}</span><span>${esc(t.requester)}, ${ago(t.at)}</span></div>
  <h1 class="doc-title" style="max-width:24ch">${esc(t.title)}</h1>
  <div class="stat"><span class="muted">Status</span><span id="stv"><i class="dot ${slug(t.status)}"></i>${t.status}</span>${!ba ? `<label class="sr" for="st">Change status</label><select id="st">${DEV_SEES.map(s => `<option ${s === t.status ? 'selected' : ''}>${s}</option>`).join('')}</select>` : ''}<span style="margin-left:auto">${roleBar()}</span></div>
  ${canAct ? `<div class="actions" style="margin-top:20px"><button class="btn primary" id="ap">Approve for the ${esc(sys.team)}</button><button class="btn" id="sb">Send back with a question</button></div><div id="sbbox" hidden style="margin-top:14px;max-width:560px"><textarea id="sbt" class="ta2" aria-label="Question for the requester" placeholder="What do you need from the requester?"></textarea><div class="actions" style="margin-top:10px"><button class="btn primary sm" id="sbs">Send to requester</button><button class="btn sm" id="sbc">Cancel</button></div></div>` : ''}
  ${(t.notes || []).length ? `<div class="notes">${t.notes.map(n => `<p><b>${esc(n.who)}</b> <span class="muted">${ago(n.at)}</span><br>${esc(n.text)}</p>`).join('')}</div>` : ''}
  <div class="split"><div><h3>Requirement draft</h3><div class="dl" id="dl" style="margin-top:12px"></div>
  <details class="more"><summary>Captured details</summary><div class="dl">${rows.map(r => `<div class="dr" style="grid-template-columns:170px 1fr"><div class="k">${esc(r.label)}</div><div class="v">${r.v ? esc(r.v) : '<span class="muted">Not given</span>'}</div></div>`).join('')}${t.files.length ? `<div class="dr" style="grid-template-columns:170px 1fr"><div class="k">Attachments</div><div class="v">${t.files.map(esc).join(', ')}</div></div>` : ''}</div></details></div>
  <div><h3>Conversation with Aimee</h3><div class="tx">${t.messages.map(m => `<div class="tm ${m.role === 'user' ? 'u' : ''}"><div class="who">${m.role === 'user' ? esc(t.requester) : 'Aimee'}</div><div>${esc(m.text)}</div></div>`).join('')}</div></div></div></main>`, 'desk');
  bindRole(() => viewTicket(id));
  const dl = $('#dl'), editable = ba && t.status !== 'Done';
  persistIfDesk = () => save(tickets);
  const paint = editing => { dl.innerHTML = draftHTML(t.draft.sections, editable, editing); bindDraft(dl, t.draft.sections, editable, paint); };
  paint(null);
  const st = $('#st'); if (st) st.onchange = e => { t.status = e.target.value; save(tickets); $('#stv').innerHTML = `<i class="dot ${slug(t.status)}"></i>${t.status}`; };
  if (canAct) {
    $('#ap').onclick = () => { t.status = 'Ready for developer'; (t.notes = t.notes || []).push({ at: Date.now(), who: 'BA', text: 'Approved for the ' + sys.team + '.' }); save(tickets); viewTicket(id); };
    $('#sb').onclick = () => { $('#sbbox').hidden = false; $('#sbt').focus(); };
    $('#sbc').onclick = () => { $('#sbbox').hidden = true; };
    $('#sbs').onclick = () => { const v = $('#sbt').value.trim(); if (!v) { $('#sbt').focus(); return; } t.status = 'Sent back'; (t.notes = t.notes || []).push({ at: Date.now(), who: 'BA', text: v }); save(tickets); viewTicket(id); };
  }
}

route();
})();
