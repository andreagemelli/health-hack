# ADR 0001: Commit to the Play track

Date: 2026-11-28 · Status: accepted

## Context
Before the event we prepared a local, offline note-taking agent for practitioners. The challenges published at kickoff favour a deployed web product: a public URL on Qovery, Claude called in production through the hackathon gateway, PR preview environments, and the Thryve wearable dataset. The Play challenge ("make health prevention a game people want to play") fits what we want to build, and the Thryve data can populate a game world.

## Decision
We build for the Play track (and the main track): a health-prevention game in which real-life signals level up a player character. The offline note-taking scope and its rules are dropped.

## Consequences
- `CLAUDE.md` carries the Play care rules (no pushing, no shaming, no medical advice), the Thryve licence rule, the Claude-gateway rule and the Qovery deploy rule.
- `scripts/check.sh` fails if hackathon-only data or a gateway key is tracked.
- Hackathon material, notes and the dataset stay local in `context/`; git holds only what the team and the deploy need.
- The stack, the leading Play topic and the role of Claude are decided next, in the grill session (see `docs/track.md`).
