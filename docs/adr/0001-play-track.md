# ADR 0001: Commit to the Play track

Date: 2026-11-28 · Status: accepted

## Context
We prepared a local practitioner-scribe agent (dictation, speaker separation, code-enforced locks, offline models). The challenges published at kickoff favour a deployed web product: a public URL on Qovery, Claude called in production through the hackathon gateway, PR preview environments, and the Thryve wearable dataset. The Play challenge ("make health prevention a game people want to play") fits what we want to build and can use Thryve data to populate a game world.

## Decision
We build for the Play track (and the main track): a health-prevention game in which real-life signals level up a player character. We drop the offline-scribe scope and its rules (local-only models, 16 GB memory budget, transcript grounding).

## Consequences
- `CLAUDE.md` now carries the Play care rules (no pushing, no shaming, no medical advice), the Thryve licence rule, the Claude-gateway rule and the Qovery deploy rule.
- `scripts/check.sh` fails if hackathon-only data or a gateway key is tracked.
- `context/fetch.sh` no longer fetches the scribe references (ASR libraries, medical dialogue datasets, model cards). Folders already on disk can be deleted.
- The stack, the leading Play topic and the role of Claude are decided next, in the grill session (see `docs/track.md`).
