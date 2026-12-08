---
name: "antigravity"
description: "Give a task to Google Antigravity, a second agent on Gemini, through its headless CLI `agy -p`. Use when I ask for Antigravity or Gemini, a second opinion or a second review from another model, or a task for Antigravity in a worktree."
disable-model-invocation: false
version: "0.2.0"
---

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
agy --help > "$R/help.txt" 2>&1; grep -oE -- '--[a-z-]+' "$R/help.txt" | sort -u
```

- If `agy` is not installed, stop and report it. A cloud session does not have it. Antigravity runs only on my machine, through Remote Control.
- If the run says that it is not signed in, stop and ask me to run `agy` one time in a terminal to sign in.
- The flags change between versions. When the help does not list a flag below, do not use it.

Done when `agy` is installed and you have the list of its flags.

## 2. Prepare the input

Do not put secrets, private files or the content of my orcbrew export in the brief.

Write the brief to `$R/brief.md` with Write, or with a quoted heredoc (`cat > "$R/brief.md" <<'BRIEF'`), so that the shell does not change its quotes. Put in it:

- the goal, in one or two sentences;
- the files, the issue (`ORC-nn`) or the input file to read;
- what it must not do. For a read-only task: "Do not edit, create or delete files, and do not run commands that change the repo." For each task: "Do not commit, push or open a PR.";
- the shape of the report, for example "a list of findings, each with file:line, the problem and the fix, at most 300 words".

For a review, a headless run can fail to run `git diff` when it has no approval for shell commands. Thus write the diff to a file first, and name that file in the brief:

```bash
git -C <checkout> diff <base>...<branch> > "$R/diff.patch"
```

For a task that edits files, make its worktree now:

```bash
git -C <checkout> fetch -q origin main
git -C <checkout> worktree add <checkout>-agy-<task> -b <branch> origin/main
cd <checkout>-agy-<task> && bun install
```

Done when `$R/brief.md` exists, and the diff file or the worktree exists when the task needs one.

## 3. Run it

Run in the same Bash call as the `cd` to the folder that Antigravity must work in: the main checkout for a read-only task, the worktree for a write task. A run can take some minutes: give the Bash call a timeout of 600000 ms, or run it in the background.

When the help lists `--output-format`, get JSON:

```bash
cd <folder> && agy -p "$(cat "$R/brief.md")" --output-format json > "$R/out.json" 2> "$R/err.txt"; echo "exit $?"
```

Then, when the exit code is 0, read the answer with `jq -r '.response' "$R/out.json"`. If the JSON has no `.response`, read `jq 'keys' "$R/out.json"` and pick the field with the answer. When the help does not list `--output-format`, send stdout to `$R/out.txt` and read that.

- **Model.** When the help lists `--model`, `--model <slug>` picks a model, and `agy models` lists the slugs. Without it, Antigravity uses its default model.
- **Permissions.** A headless run cannot ask for approval. For a read-only task, give no permission flag. For a write task, add `--dangerously-skip-permissions`, and only in the worktree of step 2. Never give that flag in the main checkout or in a checkout that other agents use.
- **Failure.** When the exit code is not 0, read the last 20 lines of `$R/err.txt` (an `AGY_ERROR` line when there is one) and report them. Do not run it again more than one time.

Done when the run exits and you have its answer or its error.

## 4. Check the result

The answer of Antigravity is the claim of a peer. It is not a fact.

- **Read-only task:** run `git -C <checkout> status --porcelain` before and after the run. If a file changed, report the files and leave them as they are.
- **Write task:** read `git -C <worktree> diff --stat`, then each file. Run the checks of the change in the worktree (`bun run lint`, the tests of the package) and keep the results.
- **Each finding:** look at the code that it names, and mark it as confirmed or not confirmed.

Done when each finding is marked, and for a write task you have the diff and the check results.

## 5. Finish (the caller)

When the `antigravity` agent ran steps 1 to 4, it reports and keeps the worktree. The caller does this step.

- Fix what is wrong in the worktree, then commit with the issue in the message. Antigravity does not commit.
- In a reply, say which findings came from Antigravity.
- When the work is merged or dropped, remove the worktree with `git worktree remove` and the folder `$R`.

Done when the result is committed or dropped, and the worktree is gone.
