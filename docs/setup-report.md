# Setup report (preflight, 2026-11-27)

Machine used to prepare the skeleton. Nothing was installed system-wide.

| Check | Result |
| --- | --- |
| macOS | 27.0.1 (build 26A434), arm64 |
| Memory | 16 GB (this is the benchmark floor in `CLAUDE.md`) |
| git | `/usr/bin/git` |
| git-lfs | **missing**. `context/fetch.sh` falls back to GitHub's LFS media URLs for PriMock57 audio. |
| gh | `/opt/homebrew/bin/gh` |
| uv | `/opt/homebrew/bin/uv` |
| bun | `~/.bun/bin/bun` |
| node | `/opt/homebrew/bin/node`, v25.2.1 (BDPM converter needs 22+: OK) |
| python3 | `/opt/homebrew/bin/python3` |
| llama-server | **missing** (not on PATH). TODO(tomorrow): `brew install llama.cpp` or use the app's own runtime. |
| hf | `~/.local/bin/hf`, v1.24.0. `hf cache scan` no longer exists in this version; `hf cache list` was used instead. |
| graphify | installed during setup: `uv tool install graphifyy` (user-level tool), skill installed with `graphify install --platform agents` → `~/.agents/skills/graphify` |

## Models already in the HF cache

From `hf cache list`, filtered on the handover's names:

| Model | Size | Notes |
| --- | --- | --- |
| `ggml-org/LFM3-Omni-2B-GGUF` | 2.4 GB | present |
| `LiquidAI/LFM3-1.7B` | 3.5 GB | present |
| `LiquidAI/LFM2.5-350M` | 714 MB | present |
| `LiquidAI/LFM2-350M-Extract` | 1.4 GB | present (related) |
| `handy-computer/parakeet-ultra-gguf` | 740 MB | present (ASR, related) |
| `LiquidAI/LFM3-Omni-2B` (safetensors) | n/a | **not cached** |
| `LiquidAI/d1-2B` | n/a | **not cached** |
| `LiquidAI/LFM2.5-Encoder-350M-PII-Detector` | n/a | **not cached** |
| any `gemma-4` | n/a | **not cached** |

## Skills

`~/.agents/skills` (symlinked into `~/.claude/skills`): brandkit, design-taste-frontend, full-output-enforcement, gpt-taste, high-end-visual-design, image-to-code, imagegen-frontend-mobile, imagegen-frontend-web, industrial-brutalist-ui, minimalist-ui, orca-cli, orca-computer-use, orchestration, redesign-existing-projects, stitch-design-taste, frontend-slides, graphify (new). The Matt Pocock skills are available as a plugin (`mattpocock-skills:*`).

## Event tooling (28 Nov)

- Qovery CLI 1.189.0 at `/opt/homebrew/bin/qovery`; Qovery agent skills installed (`qovery`, `qovery-deploy`, `qovery-preview`, `qovery-troubleshoot`, …).
- Claude goes through the hackathon gateway (`HACKATHON_AI_BASE_URL`, `HACKATHON_AI_KEY`): see `docs/track.md`.
- `llama-server` and `git-lfs` are no longer needed (scribe scope dropped, ADR 0001).

## Disk

129 GB free on the data volume. `context/` after fetch: 706 MB.
