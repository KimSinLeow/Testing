# Halo intake POC

Static site, no build step. Deploy: `vercel` from this folder (or drag the folder into Vercel).

- `kb.js`    sample systems and knowledge base (replace with Aimee's real knowledge base)
- `aimee.js` Aimee adapter. Mock brain by default. Set `HALO_CONFIG.aimeeEndpoint` in `index.html` to call the real Aimee.
  The endpoint gets `{type, systemId, messages, brief, asking, text, viaChip, done}` and returns
  `{stages:[string], reply, options:[string], cta, briefPatch:{key:value}, asking, done}`.
- `app.js`   screens: choose type, choose system, chat, review, sent, team desk
- Tickets are stored in the browser (localStorage). Use "Reset demo data" on the team desk.
