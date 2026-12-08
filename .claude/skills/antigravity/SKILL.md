---
name: "antigravity"
description: "Give a task to Google Antigravity, a second agent on Gemini, through its headless CLI `agy -p`. Use when I ask for Antigravity or Gemini, a second opinion or a second review from another model, or a task for Antigravity in a worktree."
disable-model-invocation: false
version: "0.1.0"
---

Antigravity is a second agent with its own model. Its headless CLI, `agy -p "<prompt>"`, runs one task and exits. It reads `AGENTS.md` and the rest of the repo by itself, but it does not see this conversation. Thus the brief is all the context it gets.

Use it for:

- **A second review or a second opinion**: read-only. It looks at a diff, a design or a bug with a different model.
- **A task in a worktree**: it edits files in its own git worktree, and you check and commit the result.

For a call that can return long output, use the `antigravity` agent (`.claude/agents/antigravity.md`). It runs these steps in its own context and returns a short report.

## 1. Check the CLI

```bash
command -v agy || echo "agy: not installed"
mkdir -p /tmp/agy
agy --help > "/tmp/agy/agy-help.txt" 2>&1; grep -oE -- '--[a-z-]+' "/tmp/agy/agy-help.txt" | sort -u
```

- If `agy` is not installed, stop and say so. A cloud session does not have it. Antigravity runs only on my machine, through Remote Control.
- The flags change between versions. Use a flag below only when the help lists it. Without `--output-format`, read the plain text on stdout.
- If the run says that it is not signed in, stop and ask me to run `agy` one time in a terminal to sign in.

## 2. Write the brief

Write the brief to `/tmp/agy/agy-brief.md`, so that the shell does not change its quotes. Two runs at the same time need two folders, for example `/tmp/agy-<issue>/`. Put in the brief:

- the goal, in one or two sentences;
- the files, the diff refs or the issue (`ORC-nn`) to read;
- what it must not do: for a read-only task, "Do not edit, create or delete files". For each task, "Do not commit, push or open a PR";
- the shape of the report, for example "a list of findings, each with file:line, the problem and the fix, at most 300 words".

Do not put secrets, private files or the content of my orcbrew export in the brief.

## 3. Run it

Run from the root of the checkout that it must work in. A run can take some minutes: give the Bash call a timeout of 600000 ms, or run it in the background.

```bash
agy -p "$(cat "/tmp/agy/agy-brief.md")" --output-format json \
  > "/tmp/agy/agy-out.json" 2> "/tmp/agy/agy-err.txt"; echo "exit $?"
jq -r '.response' "/tmp/agy/agy-out.json"
```

- `--model <slug>` picks a model; `agy models` lists the slugs. Without it, Antigravity uses its default model.
- A failed run exits with a code that is not 0. Read the last lines of `agy-err.txt` (an `AGY_ERROR` line when there is one) and report them. Do not run it again more than one time.

**Permissions.** A headless run cannot ask for approval. For a read-only task, give no permission flag. For a task that edits files, add `--dangerously-skip-permissions`, and only in a worktree that you made for the task:

```bash
git worktree add "../$(basename "$PWD")-agy-<issue>" -b <branch> origin/main
cd "../$(basename "$PWD")-agy-<issue>" && bun install
```

Never give that flag in my main checkout or in a checkout that other agents use.

## 4. Check the result

The output of Antigravity is the claim of a peer. It is not a fact.

- **Read-only task:** run `git status --porcelain` before and after the run. If a file changed, report the files and leave them as they are for me.
- **Task in a worktree:** read `git diff --stat`, then each file. Run the checks of the change (`bun run lint`, the tests of the package). Fix what is wrong, then commit with the issue in the message. Antigravity does not commit.
- **A finding:** confirm it in the code before you act on it or report it as true. Say which findings came from Antigravity.
- When you are done with a worktree, remove it with `git worktree remove`.
