# Project rules

> The hackathon is over (28 Nov 2026). The Qovery deployment and the Claude gateway are shut down; the rules below are kept as the record of how we worked.

- Track: AI Health Hack #2, Play challenge: "make health prevention a game people want to play". Every feature needs both ingredients, a health-prevention benefit and a game mechanic. Brief, jury criteria and deadlines: `docs/track.md`.
- Care rules, enforced in code, never by a prompt: never push someone who is run down (rest is a valid answer), no shaming, no medical advice or diagnosis. Reward consistency and personal improvement, not raw volume.
- Data is synthetic only. The Thryve wearable dataset is licensed for this hackathon only: it is never committed or baked into an image, and the deployed app loads it at runtime. Tests use fixtures we generate ourselves. `scripts/check.sh` fails if it gets tracked.
- Claude is called only through the hackathon gateway with the Anthropic SDK: base URL from `HACKATHON_AI_BASE_URL`, key from `HACKATHON_AI_KEY` (environment variables, a secret on Qovery, never in the repo). Team budget: $150.
- Deploy: Qovery, from this GitHub repo. The public URL must work at 18:00, and every pull request gets a preview environment.
- Two surfaces, one product: the 3D world (`src/`) and the Companion (`companion/`) must stay in sync (character styles, UI tokens, bars, attributes). Checklist in `docs/design-sync.md`.
- Demo language: English.
- Verify with `scripts/check.sh`. It is also run by hooks; a failure blocks completion.

# Where things are

In git:
- `docs/track.md`: the challenge, the 5 Play topics, jury criteria, side challenges, deadlines. Read it first.
- `docs/design-sync.md`: what must match between the world and the Companion.
- `README.md`: what the app is, how to run, test and deploy it, env vars, controls, repo map.
- `docs/adr/`: decisions. 0001 the Play track, 0002 3D web world + native Companion, 0003 only real life grows a Hero, 0004 Lumière (fantasy Paris), Écus and townsfolk.
- `docs/graphics.md`: how a Hero's look flows to the world and the phone, what we tried, open doubts.
- `GLOSSARY.md`: the domain language (Hero, Attribute, Check-in, Quest, Long Rest, Dungeon, Party, Companion…). Use these terms.
- `scripts/check.sh`: harness entry point (data and key guards, then all unit tests). `scripts/e2e-link.mjs` checks phone → world; `scripts/seed-wearables.mjs` pushes the wearable dataset to a running server.
- Code: `server/` (one Node process: Express API, Colyseus rooms, game rules, care filter, tests), `src/` (3D world, React Three Fiber), `companion/` (Expo app, own README), `site/` (landing site, own README and Qovery service), `public/heroes/` (KayKit CC0 models).
- Run: `AUTH_SECRET=dev-local-only npm run dev` (port 8080). Full instructions in `README.md`.
- `fixtures/`: synthetic fixtures we generate ourselves, never rows from the Thryve dataset.

Local only (gitignored, never push or copy into tracked paths):
- `context/`: index in `context/SOURCES.md`. Organizer PDFs; the Thryve dataset in `context/data/thryve/` (layout and data types in `context/docs/thryve.md`); notes in `context/docs/` (Claude gateway, Qovery, what Alan says about AI and member trust); `context/apps/tracky` as a pixel-avatar reference.
- `playground/`: throwaway brainstorm prototypes.
- `graphify-out/`: knowledge graph, if built (`graphify query "..."`). Read its report before grepping raw files.
- `.claude/skills/`: three.js / React Three Fiber skills (`cloudai-x/threejs-skills`) installed for this checkout; use them for 3D work.
