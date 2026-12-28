/* Aimee adapter.
   Mock brain by default. To connect the real Aimee, set HALO_CONFIG.aimeeEndpoint in index.html.
   POST body (JSON): { action: 'turn' | 'draft', type, systemId, messages, brief, asking, text, viaChip, done }
   action 'turn'  -> { stages:[string], reply, options:[string], placeholder, ask:boolean, cta, briefPatch:{key:value}, asking, done }
   action 'draft' -> { draft: { title, sections:[{ key, h, body }] } }                                                          */
(function () {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

  /* ---- fields every request needs ---- */
  const BASE = {
    enhancement: [
      { key: 'summary', label: 'The request' }, { key: 'area', label: 'Where in the system' },
      { key: 'users', label: 'Who it is for' }, { key: 'current', label: 'How it works today' },
      { key: 'outcome', label: 'What it should do' }, { key: 'impact', label: 'Why it matters' }],
    issue: [
      { key: 'summary', label: 'What happened' }, { key: 'area', label: 'Where it happened' },
      { key: 'steps', label: 'How often' }, { key: 'scope', label: 'Who is affected' },
      { key: 'expected', label: 'What should have happened' }, { key: 'workaround', label: 'Workaround' }]
  };
  const TAIL = {
    enhancement: [{ key: 'urgency', label: 'Needed by' }, { key: 'criteria', label: 'How we will know it works' }],
    issue: [{ key: 'urgency', label: 'Urgency' }, { key: 'criteria', label: 'How we will know it is fixed' }]
  };

  /* ---- topics Aimee recognises in the request; each adds its own follow-up questions ---- */
  const THEMES = {
    bulk: { kw: ['bulk', 'multiple', 'several', 'mass ', 'batch', 'one by one', 'one at a time', 'all at once', 'many '], qs: [
      { key: 'volume', label: 'Volume at once', text: 'How many records do you usually handle at once?', options: ['Under 10', '10 to 100', 'Over 100', 'It varies'] }] },
    report: { kw: ['report', 'export', 'csv', 'excel', 'download', 'dashboard', 'extract'], types: ['enhancement'], qs: [
      { key: 'reportcontent', label: 'What the report holds', text: 'What should the report or export contain?', options: ['The same columns as the screen', 'A new set of columns', 'Totals and summaries'] },
      { key: 'reportcadence', label: 'Who gets it and when', text: 'Who needs it, and how often?', options: ['Just me, on demand', 'My team, weekly', 'Management, monthly'] }] },
    notify: { kw: ['email', 'notification', 'notify', 'alert', 'reminder', 'message'], qs: [
      { key: 'trigger', label: 'What triggers it', text: 'What should trigger it?', options: ['A status change', 'A deadline getting close', 'A new item arriving', 'Someone doing it by hand'] },
      { key: 'recipient', label: 'Who receives it', text: 'Who should receive it?', options: ['The case owner', 'The requester', 'A manager', 'Clients'] }] },
    permission: { kw: ['permission', 'access', 'role', 'approve', 'approval', 'visible', 'restrict'], qs: [
      { key: 'roles', label: 'Who is allowed', text: 'Who should be allowed, and who should be blocked?', options: ['Managers only', 'Everyone in the team', 'Specific named users'] }] },
    data: { kw: ['field', 'column', 'import', 'upload', 'document', 'template', 'record'], qs: [
      { key: 'datachange', label: 'Type of data change', text: 'Is this new data, or a change to existing data?', options: ['A new field or data', 'A change to existing data', 'An import from another source'] }] },
    wrong: { kw: ['wrong', 'incorrect', 'mismatch', 'total', 'calculat', 'duplicate', 'missing', 'does not match', "doesn't match"], types: ['issue'], qs: [
      { key: 'example', label: 'Example', text: 'Can you give one example, with the actual and the expected value?', options: [], placeholder: 'For example: shows 120, should be 150' }] },
    broken: { kw: ['error', 'failed', 'timeout', 'timed out', 'slow', 'crash', 'spin', 'stuck', 'freez', 'not loading', 'nothing happens'], types: ['issue'], qs: [
      { key: 'errortext', label: 'Error shown', text: 'What did the error or screen say?', options: ['No message shown'], placeholder: 'Paste or type the message' }] },
    login: { kw: ['login', 'log in', 'password', 'sign in', 'locked out', 'mfa'], types: ['issue'], qs: [
      { key: 'accounttype', label: 'Accounts affected', text: 'Which accounts are affected?', options: ['Staff', 'Clients', 'Both'] }] }
  };

  function detectThemes(type, text, existing) {
    const t = ' ' + text.toLowerCase() + ' ';
    const out = (existing || []).slice();
    Object.keys(THEMES).forEach(id => {
      const th = THEMES[id];
      if (th.types && !th.types.includes(type)) return;
      if (!out.includes(id) && th.kw.some(k => t.includes(k))) out.push(id);
    });
    return out;
  }
  function themed(type, brief) {
    const ids = (brief._themes || []).filter(id => !THEMES[id].types || THEMES[id].types.includes(type));
    const firsts = ids.map(id => THEMES[id].qs[0]).filter(Boolean);
    const seconds = ids.map(id => THEMES[id].qs[1]).filter(Boolean);
    return firsts.concat(seconds).slice(0, 3);
  }
  /* The full list of things this request needs. It grows with what Aimee recognises. */
  function fieldsFor(type, brief) {
    return BASE[type].concat(themed(type, brief || {}).map(q => ({ key: q.key, label: q.label })), TAIL[type]);
  }

  const MONTHS = 'jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec';
  const URG = new RegExp('\\b(urgent(?:ly)?|asap|immediately|today|tomorrow|this week|next week|this month|end of (?:the )?(?:week|month|quarter|year)|by (?:mon|tues|wednes|thurs|fri|satur|sun)day|\\d{1,2}(?:st|nd|rd|th)? (?:' + MONTHS + ')\\w*)\\b', 'i');

  function questionFor(type, key, sys) {
    for (const id in THEMES) { const q = THEMES[id].qs.find(x => x.key === key); if (q) return q; }
    const mods = sys.modules.map(m => m.name);
    const Q = {
      area: sys.id === 'other'
        ? { text: 'Which system or process is this about?', options: ['Halo itself', 'A group-wide tool', 'Not sure'] }
        : { text: 'Which part of ' + sys.name + ' is this in?', options: mods.slice(0, 4).concat('Not sure') },
      users: { text: 'Who will use this?', options: ['Just me', 'My team', 'Several teams', 'Clients'] },
      current: { text: 'How do you handle it today?', options: ['Manually in a spreadsheet', 'A workaround in ' + (sys.id === 'other' ? 'the system' : sys.name), 'It is not done today'] },
      outcome: { text: 'What should it do once it is built?', options: ['Remove a manual step', 'Add a new screen or field', 'Add a report or export', 'Change who can see or do something'] },
      impact: { text: 'What does it cost you today?', options: ['Hours lost each week', 'Errors in client work', 'Compliance or audit risk', 'Just an improvement'] },
      urgency: type === 'issue'
        ? { text: 'How urgent is it?', options: ['Blocking work now', 'Needed today', 'This week', 'Can wait'] }
        : { text: 'When do you need it by?', options: ['This week', 'This month', 'This quarter', 'No fixed date'] },
      steps: { text: 'Does it happen every time?', options: ['Every time', 'Sometimes', 'It happened once'] },
      scope: { text: 'Who else is affected?', options: ['Only me', 'My team', 'Everyone', 'Not sure'] },
      expected: { text: 'What should have happened instead?', options: ['The data should have saved', 'The numbers should match', 'The page should have loaded'] },
      workaround: { text: 'Is there a workaround?', options: ['Yes, I am using one', 'No, I am stuck', 'Not sure'] },
      criteria: type === 'issue'
        ? { text: 'What would you check to say it is fixed?', options: ['The same steps now work', 'The numbers match', 'No error appears'], placeholder: 'Describe what you would check' }
        : { text: 'What would you check to say it works?', options: ['Fewer steps than today', 'The result matches what I expect', 'The right people see the right thing'], placeholder: 'Describe what you would check' }
    };
    return Q[key];
  }

  function detect(type, text, brief, sys) {
    const p = {}, t = text.toLowerCase();
    const set = (k, v) => { if (!brief[k] && !p[k]) p[k] = v; };
    let best = null, bestN = 0;
    sys.modules.forEach(m => { const n = m.kw.filter(k => t.includes(k)).length; if (n > bestN) { best = m; bestN = n; } });
    if (best) set('area', best.name);
    const u = text.match(URG);
    if (u) set('urgency', cap(u[0]));
    if (type === 'enhancement') {
      const w = text.match(/\b(finance|operations|ops|compliance|advis[eo]rs?|clients?|administrators?|admins?|managers?|partners?|reception|hr|my team|our team|everyone)\b/i);
      if (w) set('users', cap(w[0]));
      const c = text.match(/\b(spreadsheet|excel|manually|by hand|copy and paste|copy-paste)\b/i);
      if (c) set('current', 'Done manually (' + c[0].toLowerCase() + ')');
    } else {
      if (/\b(every time|always|each time)\b/i.test(text)) set('steps', 'Every time');
      else if (/\b(sometimes|intermittent|occasionally|randomly)\b/i.test(text)) set('steps', 'Sometimes');
      else if (/\b(just once|only once|first time)\b/i.test(text)) set('steps', 'Once');
      if (/\b(everyone|all users|whole team|entire team|all of us)\b/i.test(text)) set('scope', 'Everyone');
      else if (/\b(only me|just me|only I)\b/i.test(text)) set('scope', 'Only me');
      else if (/\b(my team|our team)\b/i.test(text)) set('scope', 'My team');
      if (/\b(stuck|blocked|cannot work|can't work|can't continue|cannot continue)\b/i.test(text)) { set('workaround', 'No workaround'); set('urgency', 'Blocking work now'); }
    }
    return p;
  }
  const nextKey = (type, brief) => { const f = fieldsFor(type, brief).find(x => x.key !== 'summary' && !brief[x.key]); return f ? f.key : null; };

  async function mock(ctx) {
    const sys = SYSTEMS[ctx.systemId], type = ctx.type, brief = ctx.brief, text = ctx.text.trim();
    const noun = type === 'issue' ? 'fix' : 'change';
    const ask = key => { const q = questionFor(type, key, sys); return { reply: q.text, options: q.options, placeholder: q.placeholder, ask: true, asking: key }; };
    const finish = extra => Object.assign({ stages: [], reply: 'That is everything I need. I have written the requirement up as a draft. Check it says what you mean, then send it to the BA team.', options: [], ask: false, cta: 'Review the draft', briefPatch: {}, asking: null, done: true }, extra);
    const withThemes = (patch, from) => { if (ctx.viaChip) return patch; const th = detectThemes(type, text, from._themes); if (th.length !== (from._themes || []).length) patch._themes = th; return patch; };

    if (!brief.summary) {
      const patch = withThemes(Object.assign({ summary: text }, detect(type, text, brief, sys)), brief);
      const merged = Object.assign({}, brief, patch);
      const t = text.toLowerCase();
      const hit = sys.known.find(k => k.kw.some(w => t.includes(w)));
      const stages = sys.id === 'other' ? ['Reading your request'] : ['Reading the ' + sys.name + ' knowledge base', 'Comparing it with your request'];
      if (hit) return { stages, reply: hit.text + ' Does that cover what you need?', options: ['That covers it', 'Not quite, I need something different'], ask: true, cta: null, briefPatch: patch, asking: 'kbcheck', done: false };
      const k = nextKey(type, merged);
      const lab = key => fieldsFor(type, merged).find(f => f.key === key).label;
      const got = Object.keys(patch).filter(x => x !== 'summary' && x !== '_themes').map(x => lab(x) + ': ' + patch[x]);
      const noted = got.length ? ' I have already noted: ' + got.join('; ') + '.' : '';
      const intro = sys.id === 'other'
        ? 'Thanks. A few quick questions so the right team can pick this up.'
        : 'Nothing in the ' + sys.name + ' knowledge base covers this' + (type === 'issue' ? ', and there is no matching known issue' : '') + ', so it needs a new ' + noun + '.' + noted + (k ? ' A few quick questions.' : '');
      if (!k) return finish({ stages, reply: intro + ' ' + finish().reply, briefPatch: patch });
      const q = ask(k);
      return Object.assign({ stages, cta: null, briefPatch: patch, done: false }, q, { reply: intro + '\n\n' + q.reply });
    }

    if (ctx.asking === 'kbcheck') {
      if (/covers it/i.test(text)) return { stages: [], reply: 'Good. No request needed. If it turns out not to be enough, tell me what is missing.', options: ['Not quite, I need something different'], ask: true, cta: null, briefPatch: {}, asking: 'kbcheck', done: false };
      const k = nextKey(type, brief), q = ask(k);
      return Object.assign({ stages: [], cta: null, briefPatch: {}, done: false }, q, { reply: 'Understood. A few quick questions.\n\n' + q.reply });
    }

    if (ctx.done) return finish({ reply: 'Added. I have updated the draft.', briefPatch: { extra: ((brief.extra ? brief.extra + '\n' : '') + text) } });

    const patch = {};
    if (ctx.asking && fieldsFor(type, brief).some(f => f.key === ctx.asking)) patch[ctx.asking] = text;
    Object.assign(patch, detect(type, text, Object.assign({}, brief, patch), sys));
    withThemes(patch, brief);
    const merged = Object.assign({}, brief, patch);
    const k = nextKey(type, merged);
    if (!k) return finish({ stages: ['Writing up the requirement'], briefPatch: patch });
    return Object.assign({ stages: [], cta: null, briefPatch: patch, done: false }, ask(k));
  }

  /* ---- the draft requirement: narrative, built only from what the requester confirmed ---- */
  function makeDraft(type, sys, brief, title) {
    const F = fieldsFor(type, brief);
    const v = k => (brief[k] || '').trim();
    const is = k => v(k) && !/^not sure$/i.test(v(k));
    const extras = themed(type, brief).filter(q => is(q.key)).map(q => q.label + ': ' + v(q.key));
    const S = [];
    S.push({ key: 'summary', h: 'Summary', body: (type === 'issue' ? 'Issue report' : 'Enhancement request') + ' for ' + sys.name + (is('area') ? ', ' + v('area') : '') + '.\n' + v('summary') });
    if (type === 'enhancement') {
      S.push({ key: 'background', h: 'Background and current process', body: is('current') ? 'Today this is handled as follows: ' + v('current') + '.' : 'Not provided.' });
      S.push({ key: 'change', h: 'Requested change', body: [is('outcome') ? v('outcome') + '.' : 'Not provided.'].concat(extras, v('extra') ? ['Additional detail: ' + v('extra').replace(/\n/g, ' ')] : []).join('\n') });
      S.push({ key: 'who', h: 'Who is affected', body: is('users') ? v('users') + '.' : 'Not provided.' });
      S.push({ key: 'impact', h: 'Business impact and urgency', body: 'Impact: ' + (is('impact') ? v('impact') : 'not provided') + '.\nNeeded by: ' + (is('urgency') ? v('urgency') : 'not provided') + '.' });
    } else {
      S.push({ key: 'background', h: 'What happened', body: [v('summary') + (/[.!?]$/.test(v('summary')) ? '' : '.')].concat(is('steps') ? ['How often: ' + v('steps') + '.'] : []).join('\n') });
      S.push({ key: 'change', h: 'Expected behaviour', body: [is('expected') ? v('expected') + '.' : 'Not provided.'].concat(extras, v('extra') ? ['Additional detail: ' + v('extra').replace(/\n/g, ' ')] : []).join('\n') });
      S.push({ key: 'who', h: 'Who is affected', body: (is('scope') ? v('scope') + '.' : 'Not provided.') + '\nWorkaround: ' + (is('workaround') ? v('workaround') : 'not confirmed') + '.' });
      S.push({ key: 'impact', h: 'Business impact and urgency', body: 'Urgency: ' + (is('urgency') ? v('urgency') : 'not provided') + '.' });
    }
    S.push({ key: 'criteria', h: 'Acceptance criteria', body: is('criteria') ? '- ' + v('criteria') : 'Not provided.' });
    const open = F.filter(f => f.key !== 'summary' && !is(f.key)).map(f => '- ' + f.label + ': not confirmed by the requester');
    S.push({ key: 'open', h: 'Open questions', body: open.length ? open.join('\n') : 'None. Everything above was confirmed by the requester.' });
    return { title, sections: S };
  }

  async function respond(ctx) {
    const ep = (window.HALO_CONFIG || {}).aimeeEndpoint;
    if (ep) { const r = await fetch(ep, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(Object.assign({ action: 'turn' }, ctx)) }); return r.json(); }
    await sleep(500); return mock(ctx);
  }
  async function draft(ctx) {
    const ep = (window.HALO_CONFIG || {}).aimeeEndpoint;
    if (ep) { const r = await fetch(ep, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(Object.assign({ action: 'draft' }, ctx)) }); return (await r.json()).draft; }
    await sleep(900); return makeDraft(ctx.type, SYSTEMS[ctx.systemId], ctx.brief, ctx.title);
  }
  function opener(type, sys) {
    return type === 'issue'
      ? (sys.id === 'other' ? 'What went wrong, and in which system?' : 'What went wrong in ' + sys.name + '?') + ' Write it however it comes. I will ask for anything that is missing.'
      : (sys.id === 'other' ? 'What would you like changed or added, and in which system?' : 'What would you like changed or added in ' + sys.name + '?') + ' Write it however it comes. I will ask for anything that is missing.';
  }
  window.Aimee = { respond, draft, makeDraft, fieldsFor, questionFor, opener };
})();
