#!/usr/bin/env bash
# Harness entry point. Exit 2 on failure: with exit 1, Claude Code marks the task complete anyway.
set -uo pipefail
cd "$(dirname "$0")/.."

fail() { echo "check failed: $*" >&2; exit 2; }

# Stop-hook stdin has "stop_hook_active": once checks can fail, consider exit 0 when true to avoid a block loop (Claude Code caps at 8).
# TODO(tomorrow): lint for the chosen stack
# TODO(tomorrow): unit tests
# TODO(phase 3): eval against fixtures/ with a pass/fail threshold
# TODO(phase 3): test that app code calls no host other than localhost

echo "check: nothing to verify yet (skeleton)"
exit 0
