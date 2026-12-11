#!/usr/bin/env python3
"""Stop hook: if code or data changed (uncommitted), run the tests and eslint on the changed files.
On failure Claude is sent back to fix it (exit 2), at most 3 times in a row per session."""
import json, os, subprocess, sys, tempfile

data = json.load(sys.stdin) if not sys.stdin.isatty() else {}
root = os.environ.get("CLAUDE_PROJECT_DIR") or os.getcwd()
os.chdir(root)

status = subprocess.run(["git", "status", "--porcelain", "--", "src", "scripts", "package.json"],
                        capture_output=True, text=True).stdout
changed = [line[3:].split(" -> ")[-1].strip('"') for line in status.splitlines()]
if not changed:
    sys.exit(0)

counter = os.path.join(tempfile.gettempdir(), f"claude-verify-{data.get('session_id', 'x')}")
tries = int(open(counter).read()) if os.path.exists(counter) else 0

def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    return r.returncode, (r.stdout + r.stderr)

code, out = run(["npx", "vitest", "run"])
lint_files = [f for f in changed if f.endswith((".ts", ".tsx", ".js", ".mjs")) and os.path.isfile(f)]
if code == 0 and lint_files:
    code, out = run(["npx", "eslint", *lint_files])

if code == 0:
    if os.path.exists(counter):
        os.remove(counter)
    sys.exit(0)

if tries >= 3:
    os.remove(counter)
    print(json.dumps({"systemMessage": "Tests or lint still fail after 3 tries; stopped anyway. Check `npm test` / `npm run lint`."}))
    sys.exit(0)

open(counter, "w").write(str(tries + 1))
tail = "\n".join(out.strip().splitlines()[-40:])
print(f"Tests or lint fail. Fix them before finishing (try {tries + 1}/3):\n{tail}", file=sys.stderr)
sys.exit(2)
