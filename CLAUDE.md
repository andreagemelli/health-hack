# Project rules

- Mock or synthetic data only. Never real patient data.
- Offline at runtime: no network calls from app code except to local model servers on localhost.
- Notes are extraction grounded in the transcript or document, with source spans. The app never generates a diagnosis.
- Locks and access rules are enforced in code, never by a prompt.
- Memory budget: all models together must fit a 16 GB Apple Silicon Mac with the app running. That machine is the floor we benchmark from.
- Demo language: English.
- Context for agents lives in `context/` (see `context/SOURCES.md`). If a graphify report exists (`graphify-out/GRAPH_REPORT.md`; query with `graphify query "..."`), read it before grepping raw files.
- Verify with `scripts/check.sh`. It is also run by hooks; a failure blocks completion.
