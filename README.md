# Halo intake POC

Static site, no build step. Deploy: `vercel` from this folder (or drag the folder into Vercel).

- Flow: chat with Aimee, draft requirement confirmed by the requester, BA review (approve or send back), then developer.
- `kb.js`    sample systems and knowledge base (replace with Aimee's real knowledge base)
- `aimee.js` Aimee adapter. Mock brain by default. Set `HALO_CONFIG.aimeeEndpoint` in `index.html` to call the real Aimee.
  The endpoint gets `{action:'turn'|'draft', type, systemId, messages, brief, asking, text, viaChip, done}`.
  'turn' returns `{stages, reply, options, placeholder, ask, cta, briefPatch, asking, done}`; 'draft' returns `{draft:{title, sections:[{key,h,body}]}}`. See the header of `aimee.js`.
- `app.js`   screens: choose type, choose system, chat, review, sent, team desk
- Tickets are stored in the browser (localStorage). Use "Reset demo data" on the team desk.
