#!/usr/bin/env bash
# Usage: run.sh <arm: noskill|told> <rep> [prompt-override]   -> runs/<arm>-<rep>/
# Hermetic-ish: project settings only (no user hooks/plugins/CLAUDE.md expected), no MCP, one pinned model.
set -euo pipefail
H="$(cd "$(dirname "$0")" && pwd)"; B="$H/.."
ARM="$1"; REP="$2"; PROMPT_OVERRIDE="${3:-}"
MODEL="claude-sonnet-5-5"; MAXTURNS=40; TIMEOUT=900
R="$B/runs/$ARM-$REP"; rm -rf "$R"; mkdir -p "$B/runs"
cp -Rc "$B/base" "$R"
SK=(--disable-slash-commands)
if [ "$ARM" = "told" ]; then
  mkdir -p "$R/.claude/skills"; cp -R "$H/skill/backend-ts-patterns" "$R/.claude/skills/"; SK=()
fi
( cd "$R" && git init -q && git add -A && git -c user.name=h -c user.email=h@h commit -qm setup )
if [ -n "$PROMPT_OVERRIDE" ]; then P="$PROMPT_OVERRIDE"
else P="$(cat "$H/task.txt")"; [ "$ARM" = "told" ] && P="$P $(cat "$H/told.txt")"; fi
cd "$R"
perl -e 'alarm shift; exec @ARGV' "$TIMEOUT" claude -p "$P" \
  --model "$MODEL" --max-turns "$MAXTURNS" \
  --setting-sources project --strict-mcp-config ${SK[@]+"${SK[@]}"} \
  --permission-mode acceptEdits \
  --allowedTools "Read,Edit,Write,Glob,Grep,Bash(pnpm:*),Bash(npx:*),Bash(git:*),Bash(ls:*),Bash(cat:*),Bash(grep:*),Bash(find:*)" \
  --no-session-persistence --output-format stream-json --verbose \
  < /dev/null > "$R/../$ARM-$REP.jsonl" 2> "$R/../$ARM-$REP.err" || echo "exit=$?" >> "$R/../$ARM-$REP.err"
