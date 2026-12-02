#!/bin/zsh
# Overnight agent runs. Started by launchd (~/Library/LaunchAgents/com.topbins.agents-nightly.plist) at 01:00.
# One agent at a time, in order. Never pushes: only Ben pushes, from the Agent Hub.
export PATH=/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin
ROOT=/Users/benlaws/Documents/top-bins
BIN=$(ls -d "$HOME"/.vscode/extensions/anthropic.claude-code-*/resources/native-binary/claude 2>/dev/null | sort -V | tail -1)
LOG="$ROOT/agents/shared/nightly/$(date +%F).log"
cd "$ROOT" || exit 1
caffeinate -i -w $$ &                       # keep the Mac awake while this runs (lid must be open)

say() { echo "$(date +%H:%M) $*" >> "$LOG"; }
status() { python3 -c "import json,sys;print(json.load(open(sys.argv[1])).get('status',''))" "$ROOT/agents/$1/status.json" 2>/dev/null; }
busy() { "$BIN" agents --json 2>/dev/null | python3 -c "import json,sys;sys.exit(0 if any(x.get('name')=='$1-run' and x.get('status') in ('busy','waiting') for x in json.load(sys.stdin)) else 1)"; }

run() { # id, minutes, extra prompt
  local id=$1 mins=$2 extra=$3
  if busy "$id"; then say "$id skipped: already running from the hub"; return; fi
  local name=$(python3 -c "import json;print(json.load(open('agents/config.json'))['agents']['$id']['name'])")
  local prompt="You are the $name agent, running overnight while Ben sleeps. Read agents/shared/rules.md and agents/$id/agent.md, then run the first task in agents/$id/tasks.md that isn't done, keeping agents/$id/status.json and agents/$id/log/feed.jsonl updated as you go. If you need Ben's input, write the question in your feed, set status.json to needs-approval or blocked with the question as the task, and stop. Work in git worktrees with Bash (cd and absolute paths), not the EnterWorktree tool. Never push. $extra Your final answer is a 2-line summary."
  say "$id start"
  perl -e 'alarm shift; exec @ARGV' $((mins * 60)) "$BIN" -p --permission-mode auto --name "nightly-$id" "$prompt" >> "$LOG" 2>&1
  say "$id end ($?) status=$(status $id)"
}

say "night start"
# Focus from 2026-12-02 (Ben): social video research and 3D golf. See agents/shared/rules.md.
run ux-tester   70 "Tonight: verify every built proposal first (standing work 1), then carry on with your task if time allows."
run ui-reviewer 70 "Tonight: verify every built type: ui proposal first, then carry on with your task if time allows."
run game-designer 60 "Tonight: 3D golf research and design (your first task that isn't done)."
for i in 1 2 3; do
  s=$(status builder); [[ $s == blocked || $s == needs-approval ]] && { say "builder stopped: $s"; break; }
  run builder 100 "Build exactly one proposal (step 0b auto-merges first), then stop."
done
run ux-tester   45 "Tonight's second pass: only verify built proposals, then stop."
run social-video 70 "Run your first task that isn't done (research comes before the next video)."
run pm          25 ""
say "night end"
