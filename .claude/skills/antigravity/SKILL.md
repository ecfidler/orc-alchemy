---
name: "antigravity"
description: "Claude Code only, never Antigravity itself. Give a task to Google Antigravity through its headless CLI `agy -p`. Use when I ask for Antigravity, a second opinion or a second review from another model, or a task for Antigravity in a worktree."
disable-model-invocation: false
version: "0.4.0"
---

**For Claude Code only.** If you are Antigravity, ignore this skill and do not run `agy`.

`.agents/skills.json` gives Antigravity the skills in `.claude/skills/` without this one, and the `deny` lists below block `agy` in each run.

Antigravity is a second agent with its own model. Its headless CLI, `agy -p "<prompt>"`, runs one task and exits. It reads `AGENTS.md` and the rest of the repo by itself, but it does not see this conversation. Thus the brief is all the context it gets.

Use it for:

- **A second review or a second opinion**: read-only. It looks at a diff, a design or a bug with a different model.
- **A task in a worktree**: it edits files in its own git worktree, and the caller checks and commits the result.

For a call that can return long output, use the `antigravity` agent (`.claude/agents/antigravity.md`). It runs steps 1 to 4 in its own context and returns a short report. The caller then does step 5.

Each run has its own folder, `/tmp/agy-<task>/`, where `<task>` is the issue (`orc-441`) or a short name. Two runs at the same time thus do not overwrite their files. Below, `$R` is that folder. The working folder of the shell does not carry over between Bash calls: give each command its absolute paths.

## 1. Check the CLI

```bash
command -v agy >/dev/null || { echo "agy is not installed: Antigravity runs only on the owner's machine"; exit 1; }
R=/tmp/agy-<task>; mkdir -p "$R"
agy --help > "$R/help.txt" 2>&1; grep -oE -- '(^|[ ,])--?[a-z][a-z-]*' "$R/help.txt" | tr -d ' ,' | sort -u
```

- If `agy` is not installed, stop and report it. A cloud session does not have it. Antigravity runs only on my machine, through Remote Control.
- If the run says that it is not signed in, stop and ask me to run `agy` one time in a terminal to sign in.
- `agy` writes logs and `installation_id` under `~/.gemini/antigravity-cli/`. If the run fails with `read-only file system` on that path, the outer shell sandbox blocked it, not sign-in.
- The flags change between versions. When the help does not list a flag below, do not use it.

Done when `agy` is installed and you have the list of its flags.

## 2. Prepare the input

Do not put secrets, private files or the content of my orcbrew export in the brief.

Write the brief to `$R/brief.md` with Write, or with a quoted heredoc (`cat > "$R/brief.md" <<'BRIEF'`), so that the shell does not change its quotes. Put in it:

- the goal and why the change exists (1 to 3 sentences, or the spec path), so Antigravity does not flag planned design choices;
- the files, the issue (`ORC-nn`), or the input file to read;
- the non-interactive rule: "This is a non-interactive headless run. Do not ask clarifying questions or call `ask_question`. Make reasonable assumptions, list them under Open Questions, and complete the task. Do not run `agy` and do not use the `antigravity` skill.";
- scope and boundaries. For a read-only task: "Read the diff and surrounding files, verify every `file:line` against the working tree, and leave all files unchanged. Do not call MCP tools." For a write task: "Edit only files in this worktree. Leave changes uncommitted, do not push or open a PR, and do not call MCP tools. Follow the repo check rules in `.claude/agents/worker.md` and run `<package checks>` before your report.";
- the shape of the report, for example "findings grouped by severity, each with `file:line`, the problem, and the fix". Do not cap Antigravity's own answer at 300 words; the `antigravity` agent trims the report for the caller in step 4.

For a read-only task, save the baseline working tree state and write the diff when reviewing a branch:

```bash
git -C <checkout> status --porcelain > "$R/status-before.txt"
git -C <checkout> diff <base>...<branch> > "$R/diff.patch"
```

`agy` has no built-in `Grep` or `Glob` tool; it searches through `run_command`. A headless run in auto mode also runs commands that no rule names (agy 1.5.27 ran `ls`, `cat` and `date` that way). Thus the `deny` list is the guard that counts. For a read-only task, write `$R/settings.json` to allow search commands inside the sandbox and block edits and MCP tools:

```json
{
  "agentMode": "auto",
  "enableTerminalSandbox": true,
  "permissions": {
    "allow": [
      "command(rg)",
      "command(grep)",
      "command(find)",
      "command(ls)",
      "command(git status)",
      "command(git diff)",
      "command(git log)",
      "command(git show)"
    ],
    "deny": [
      "write_file(*)",
      "command(git commit)",
      "command(git push)",
      "command(git checkout)",
      "command(git reset)",
      "command(rm)",
      "command(gh)",
      "command(agy)",
      "mcp(*)"
    ]
  }
}
```

For a task that edits files, create its worktree from `<base>` (for example `origin/main` or the parent branch of a stacked PR) and write `$R/settings.json`:

```bash
git -C <checkout> fetch -q origin
git -C <checkout> worktree add <checkout>-agy-<task> -b <branch> <base>
cd <checkout>-agy-<task> && bun install
```

```json
{
  "agentMode": "auto",
  "enableTerminalSandbox": true,
  "permissions": {
    "deny": [
      "command(git commit)",
      "command(git push)",
      "command(gh)",
      "command(agy)",
      "mcp(*)"
    ]
  }
}
```

Done when `$R/brief.md` and `$R/settings.json` exist, and `$R/status-before.txt`, `$R/diff.patch`, or the worktree exists when the task needs one.

## 3. Run it

Run in the same Bash call as the `cd` to the folder that Antigravity must work in: the main checkout for a read-only task, the worktree for a write task. A run can take some minutes: give the Bash call a timeout of 600000 ms, or run it in the background. Pass `--print-timeout 9m` so `agy` exits cleanly and writes its JSON before the shell timeout kills it.

Always pass `--add-dir "$R"` when the brief names files in `$R`, so Antigravity can read `$R/diff.patch` without a permission denial. When the help lists the flags below, run:

```bash
cd <folder> && agy -p "$(cat "$R/brief.md")" \
  --sandbox --add-dir "$R" --settings "$R/settings.json" \
  --print-timeout 9m --output-format json \
  > "$R/out.json" 2> "$R/err.txt"; echo "exit $?"
```

When the exit code is 0, check `jq -r '.status' "$R/out.json"`, then `jq '.denied_actions' "$R/out.json"`. A refused action ("headless cannot prompt") still gives `SUCCESS` and exit 0, but `.response` can be empty: report the refused actions, and treat an empty `.response` as a failure. When `.status` is `SUCCESS` and `.response` is not empty, read `.response` (or `.structured_output` when you passed `--json-schema`) and keep `.conversation_id` for follow-ups. If the JSON has no `.response`, read `jq 'keys' "$R/out.json"` and pick the field with the answer. When the help does not list `--output-format`, send stdout to `$R/out.txt` and read that.

- **Effort and model.** Pass `--effort high` for reviews or hard bugs, and `--effort medium` for routine tasks. Pass `--model <slug>` to pin a model (`agy models` lists the slugs). Without it, Antigravity uses its default model.
- **Structured reviews.** For reviews that need a fixed shape, pass `--json-schema <path>` and read `.structured_output`.
- **Auto mode.** Set auto mode with `"agentMode": "auto"` in `$R/settings.json`, not with `--mode auto`. In agy 1.5.27, print mode checks the `--mode auto` flag before sign-in, warns "not available for this account" and runs in the default mode. If `$R/err.txt` has that warning, say in the report which mode ran.
- **Permissions fallback.** Auto mode with `--sandbox` approves workspace edits and sandboxed commands in the worktree while keeping OS containment. Use `--dangerously-skip-permissions` only when a worktree task needs an unsandboxed command that `auto` mode denies, and keep `--settings "$R/settings.json"` so the `deny` rules still hold. Never pass `--dangerously-skip-permissions` in the main checkout or in a checkout that other agents use.
- **Follow-up.** To ask a follow-up question in the same session, pass `--conversation <id>` with the `.conversation_id` from `$R/out.json`.
- **Failure.** When the exit code is not 0 or `.status` is not `SUCCESS`, read `.error` and `.finished_reason` (for example `print_timeout`, with exit 3) from `$R/out.json` and the last 20 lines of `$R/err.txt`. Do not run it again more than one time.

Done when the run exits and you have its answer, its `conversation_id`, or its error.

## 4. Check the result

The answer of Antigravity is the claim of a peer. It is not a fact.

- **Read-only task:** compare `git -C <checkout> status --porcelain` against `$R/status-before.txt`. If a file changed, report the files and leave them as they are.
- **Write task:** read `git -C <worktree> status --short` (it also shows new files) and `git -C <worktree> diff --stat`, then each file. Run the checks of the change in the worktree (`bun run lint`, the tests of the package) and keep the results.
- **Each finding:** look at the code that it names, and mark it as confirmed or not confirmed.

Done when each finding is marked, and for a write task you have the diff and the check results.

## 5. Finish (the caller)

When the `antigravity` agent ran steps 1 to 4, it reports and keeps the worktree. The caller does this step.

- If a small follow-up is needed, resume the session with `--conversation <id>` before removing the worktree.
- Fix what is wrong in the worktree, then commit with the issue in the message. Antigravity does not commit.
- In a reply, say which findings came from Antigravity.
- When the work is merged or dropped, remove the worktree with `git worktree remove` and the folder `$R`.

Done when the result is committed or dropped, and the worktree is gone.
