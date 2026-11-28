# Project rules

- Track: AI Health Hack #2, Play challenge: "make health prevention a game people want to play". Every feature needs both ingredients, a health-prevention benefit and a game mechanic. Brief, jury criteria and deadlines: `docs/track.md`.
- Care rules, enforced in code, never by a prompt: never push someone who is run down (rest is a valid answer), no shaming, no medical advice or diagnosis. Reward consistency and personal improvement, not raw volume.
- Data is synthetic only. The Thryve wearable dataset is licensed for this hackathon only: it lives in `context/data/` (gitignored), is never committed or baked into an image, and the deployed app loads it at runtime. Tests use fixtures we generate ourselves. `scripts/check.sh` fails if it gets tracked.
- Claude is called only through the hackathon gateway with the Anthropic SDK: base URL from `HACKATHON_AI_BASE_URL`, key from `HACKATHON_AI_KEY` (environment variables, a secret on Qovery, never in the repo). Team budget: $150.
- Deploy: Qovery, from this GitHub repo. The public URL must work at 18:00, and every pull request gets a preview environment.
- Demo language: English.
- Context for agents lives in `context/` (see `context/SOURCES.md`). If a graphify report exists (`graphify-out/GRAPH_REPORT.md`; query with `graphify query "..."`), read it before grepping raw files.
- Verify with `scripts/check.sh`. It is also run by hooks; a failure blocks completion.
