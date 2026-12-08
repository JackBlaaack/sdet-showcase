#!/usr/bin/env bash
# Build the fixture and the tested skill copy next to this folder.
# Usage: prepare-fixture.sh <path to an orders-sut checkout> <path to a claude-harness checkout>
# Result: ../base (fixture, deps installed, typecheck green) and ./skill/backend-ts-patterns (tested revision).
set -euo pipefail
H="$(cd "$(dirname "$0")" && pwd)"; SRC="$1"; REPO="$2"   # REPO = claude-harness checkout, where skills/backend-ts-patterns lives
TESTED_HASH="2e4b6e6a3f37"   # sha1 over the skill files sorted by path, first 12 hex chars

# Fixture: no .git (no history leak), no BUGS.sealed.md (sealed bug list of the practice project).
rsync -a --exclude .git --exclude BUGS.sealed.md --exclude node_modules "$SRC"/ "$H/../base/"
( cd "$H/../base" && pnpm install --frozen-lockfile && pnpm typecheck )

# Skill: the revision the smoke ran on = the commit that first added SKILL.md (before the normalization row).
FIRST="$(git -C "$REPO" log --diff-filter=A --format=%H -1 -- skills/backend-ts-patterns/SKILL.md)"
mkdir -p "$H/skill/backend-ts-patterns"
git -C "$REPO" show "$FIRST:skills/backend-ts-patterns/SKILL.md" > "$H/skill/backend-ts-patterns/SKILL.md"
GOT="$(cd "$H/skill/backend-ts-patterns" && find . -type f | sort | xargs cat | shasum | cut -c1-12)"
[ "$GOT" = "$TESTED_HASH" ] || echo "WARNING: skill hash $GOT != $TESTED_HASH (history rewritten?); results are for $TESTED_HASH" >&2
echo "ok: fixture in $H/../base, skill $GOT"
