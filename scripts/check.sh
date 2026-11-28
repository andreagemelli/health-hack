#!/usr/bin/env bash
# Harness entry point. Exit 2 on failure: with exit 1, Claude Code marks the task complete anyway.
# Stop-hook stdin has "stop_hook_active": once checks can fail on code, consider exit 0 when true (Claude Code caps block loops at 8).
set -uo pipefail
cd "$(dirname "$0")/.."

fail() { echo "check failed: $*" >&2; exit 2; }

# Hackathon-only data (Thryve licence) must never be tracked or staged.
tracked=$(git ls-files -- 'context/data' ':(icase)*thryve*' 2>/dev/null)
[ -z "$tracked" ] || fail "hackathon-only data is tracked, remove it with 'git rm --cached': $tracked"

# The gateway key lives in Qovery secrets and local env, never in the repo.
git grep -nE 'HACKATHON_AI_KEY *[:=] *["'\'']?[A-Za-z0-9_-]{12,}' -- . ':!scripts/check.sh' >/dev/null 2>&1 \
  && fail "a HACKATHON_AI_KEY value is committed; move it to an env var / Qovery secret"

# Unit tests (care rules today; scoring curves next).
[ -d node_modules ] || fail "run 'npm install' first"
npm test --silent >/dev/null 2>&1 || fail "unit tests failed, run 'npm test'"
# TODO: test that the app never shames or pushes a run-down player (fixtures we generate ourselves)

echo "check: ok (data and secret guards, unit tests)"
exit 0
