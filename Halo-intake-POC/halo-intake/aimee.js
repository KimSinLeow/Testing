/* Aimee adapter.
   Mock brain by default. To connect the real Aimee set HALO_CONFIG.aimeeEndpoint in index.html.
   The endpoint receives the ctx below as JSON and must return the same shape the mock returns:
   { stages: [string], reply: string, options: [string], cta: string|null,
     briefPatch: { key: value }, asking: string|null, done: boolean }          */
(function () {
  const SCHEMA = {
    enhancement: [
      { key: 'summary', label: 'The request' }, { key: 'area', label: 'Where in the system' },
      { key: 'users', label: 'Who it is for' }, { key: 'current', label: 'How it works today' },
      { key: 'outcome', label: 'What it should do' }, { key: 'impact', label: 'Why it matters' },
      { key: 'urgency', label: 'Needed by' }],
    issue: [
      { key: 'summary', label: 'What happened' }, { key: 'area', label: 'Where it happened' },
      { key: 'steps', label: 'How often' }, { key: 'scope', label: 'Who is affected' },
      { key: 'expected', label: 'What should have happened' }, { key: 'workaround', label: 'Workaround' },
      { key: 'urgency', label: 'Urgency' }]
  };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const MONTHS = 'jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec';
  const URG = new RegExp('\\b(urgent(?:ly)?|asap|immediately|today|tomorrow|this week|next week|this month|end of (?:the )?(?:week|month|quarter|year)|by (?:mon|tues|wednes|thurs|fri|satur|sun)day|\\d{1,2}(?:st|nd|rd|th)? (?:' + MONTHS + ')\\w*)\\b', 'i');

  function questionFor(type, key, sys) {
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
      workaround: { text: 'Is there a workaround?', options: ['Yes, I am using one', 'No, I am stuck', 'Not sure'] }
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

  function nextKey(type, brief) {
    const s = SCHEMA[type].find(f => f.key !== 'summary' && !brief[f.key]);
    return s ? s.key : null;
  }

  async function mock(ctx) {
    const sys = SYSTEMS[ctx.systemId], type = ctx.type, brief = ctx.brief, text = ctx.text.trim();
    const noun = type === 'issue' ? 'fix' : 'change';
    const ask = key => { const q = questionFor(type, key, sys); return { reply: q.text, options: q.options, asking: key }; };
    const finish = (extra) => Object.assign({ stages: [], reply: "That is everything the developer needs. Check the brief, then send it.", options: [], cta: 'Review the brief', briefPatch: {}, asking: null, done: true }, extra);

    if (!brief.summary) {
      const patch = Object.assign({ summary: text }, detect(type, text, brief, sys));
      const merged = Object.assign({}, brief, patch);
      const t = text.toLowerCase();
      const hit = sys.known.find(k => k.kw.some(w => t.includes(w)));
      const stages = sys.id === 'other' ? ['Reading your request'] : ['Reading the ' + sys.name + ' knowledge base', 'Comparing it with your request'];
      if (hit) return { stages, reply: hit.text + ' Does that cover what you need?', options: ['That covers it', 'Not quite, I need something different'], cta: null, briefPatch: patch, asking: 'kbcheck', done: false };
      const k = nextKey(type, merged);
      const lab = k => SCHEMA[type].find(f => f.key === k).label;
      const got = Object.keys(patch).filter(x => x !== 'summary').map(x => lab(x) + ': ' + patch[x]);
      const noted = got.length ? ' I have already noted: ' + got.join('; ') + '.' : '';
      const intro = sys.id === 'other'
        ? 'Thanks. A few quick questions so the right team can pick this up.'
        : 'Nothing in the ' + sys.name + ' knowledge base covers this' + (type === 'issue' ? ', and there is no matching known issue' : '') + ', so it needs a new ' + noun + '.' + noted + (k ? ' A few quick questions.' : '');
      if (!k) return finish({ stages, reply: intro + ' That is everything the developer needs. Check the brief, then send it.', briefPatch: patch });
      const q = ask(k);
      return { stages, reply: intro + '\n\n' + q.reply, options: q.options, cta: null, briefPatch: patch, asking: q.asking, done: false };
    }

    if (ctx.asking === 'kbcheck') {
      if (/covers it/i.test(text)) return { stages: [], reply: 'Good. No request needed. If it turns out not to be enough, come back and tell me what is missing.', options: ['Not quite, I need something different'], cta: null, briefPatch: {}, asking: 'kbcheck', done: false };
      const k = nextKey(type, brief);
      const q = ask(k);
      return { stages: [], reply: 'Understood. A few quick questions.\n\n' + q.reply, options: q.options, cta: null, briefPatch: {}, asking: q.asking, done: false };
    }

    if (ctx.done) return finish({ stages: [], reply: 'Added to the brief.', briefPatch: { extra: ((brief.extra ? brief.extra + '\n' : '') + text) } });

    const patch = {};
    if (ctx.asking && SCHEMA[type].some(f => f.key === ctx.asking)) patch[ctx.asking] = text;
    Object.assign(patch, detect(type, text, Object.assign({}, brief, patch), sys));
    const k = nextKey(type, Object.assign({}, brief, patch));
    if (!k) return finish({ stages: ['Checking the brief is complete'], briefPatch: patch });
    const q = ask(k);
    return { stages: [], reply: q.reply, options: q.options, cta: null, briefPatch: patch, asking: q.asking, done: false };
  }

  async function respond(ctx) {
    const ep = (window.HALO_CONFIG || {}).aimeeEndpoint;
    if (ep) { const r = await fetch(ep, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(ctx) }); return r.json(); }
    await sleep(500);
    return mock(ctx);
  }

  function opener(type, sys) {
    const where = sys.id === 'other' ? 'Which system is it, and what' : 'What';
    return type === 'issue'
      ? (sys.id === 'other' ? 'What went wrong, and in which system?' : 'What went wrong in ' + sys.name + '?') + ' Write it however it comes. I will ask for anything that is missing.'
      : (sys.id === 'other' ? 'What would you like changed or added, and in which system?' : 'What would you like changed or added in ' + sys.name + '?') + ' Write it however it comes. I will ask for anything that is missing.';
  }

  window.Aimee = { respond, schema: t => SCHEMA[t], questionFor, opener };
})();
