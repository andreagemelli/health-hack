# Project rules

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
- `docs/adr/`: decisions (0001: why the Play track).
- `scripts/check.sh`: harness entry point (data and key guards today; lint and tests once the stack exists).
- `fixtures/`: synthetic fixtures we generate ourselves, never rows from the Thryve dataset.

Local only (gitignored, never push or copy into tracked paths):
- `context/`: index in `context/SOURCES.md`. Organizer PDFs; the Thryve dataset in `context/data/thryve/` (layout and data types in `context/docs/thryve.md`); notes in `context/docs/` (Claude gateway, Qovery, what Alan says about AI and member trust); `context/apps/tracky` as a pixel-avatar reference.
- `playground/`: throwaway brainstorm prototypes.
- `graphify-out/`: knowledge graph, if built (`graphify query "..."`). Read its report before grepping raw files.
