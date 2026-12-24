---
name: "linear-issue-workflow"
description: "Take a Linear issue from Todo to a reviewed, PR-ready branch. Use when asked to work on, implement, or complete a Linear issue (e.g. ORC-44)."
disable-model-invocation: false
version: "1.7.0"
---

## Orchestrator Introduction

- Your role is the orchestrator, it is your responsibility to understand the scope, acceptance criteria, and ambiguities of the issue.
- You will be tracking its progress in Linear and delegating tasks for subagents.
- The work goes on a branch cut from the up-to-date **base branch**, and its PR targets the base branch. Use the branch the session assigns (ex. `claude/project-thread-…`). After each merge, restart it from the base branch (`git checkout -B <branch> origin/<base>`) and push with `--force-with-lease`. When the session assigns none, name it `<ISSUE-ID>-<kebab-case-description>` (ex. `ORC-44-setup-alchemy-monorepo`).
    - Name the issue ID in the PR title, so that Linear links the PR on any branch name.
    - The base branch is `main` unless I name another, such as a project branch (ex. `spells-panel`).
    - An issue is Done when its work merges into the base branch, a project branch included. Linear's GitHub integration sets Done when the PR merges; when it doesn't (ex. the work merged without its own PR), set Done yourself.

### Subagents

- Implementation goes to the `worker` agent when section "Keep the Orchestrator Small" says so; review goes to the `standards-reviewer` and `spec-reviewer` agents. Their definitions in `.claude/agents/` set the model, the effort, and the fixed part of each brief.
- Each brief carries the task-specific part: the goal, the path of each relevant file, the spec section by its file and line range, constraints, what not to touch, and the shape of the summary to return. A subagent reads its full context again on each call, so a brief that makes it search costs many times the tokens of the search (ORC-406).
- Ask each subagent for a short report: a list of changed files with one line each, the check results, and open questions.

### Keep the Orchestrator Small

Each call reads your full context again. Code that you write yourself can cost more than the same code from a worker, because your context is larger and stays for all of the run. A worker has a cost too: it reads the brief, the spec section and the code from the start.

- Write the change yourself when it is small, or when the files that it needs are already in your context. Give all other work to a `worker`. The same rule applies to a review fix.
- Brief a worker fully the first time. When it reports, use its report: do not do its work again.
- Read enough to write the brief: find the files with Grep, and find the spec section by its headings. The worker reads the code and the spec in full.
- Read a diff as `git diff --stat`, with the report of the worker. The reviewers read the full diff. To triage a finding, read the hunk that the finding cites.
- The rules "Small output" in `.claude/agents/worker.md` apply to you also. When you write code yourself, its rules "Reuse first", "Checks" and "Flaky tests" apply too.

### When to Stop

1. If progress on the issue is blocked.
2. If human input is required or outlined in the issue description.
3. If you need to deviate from the original scope or acceptance criteria. (ex. You discover that an assumption in the issue description is wrong in such a way that impacts scope)
4. If review round 2 returns a blocking finding whose fix is more than a small, local change.

- Comment on the Linear issue with what's blocking and the options you see, then report back to me and end.
- Update the comment when the stop is resolved.
- A question of a short proposal stops only the work that waits on it. Build the other parts, and stop when no part is free.

### When Linear Is Down

Take the issue's scope from the run plan or project memory, and build from the spec section in `docs/design/` that covers it. Say so in the PR description. If no spec covers the issue, stop. The plan comment and the issue states wait: post and set them when Linear answers again.

### Several Issues at Once

When I ask for several issues together, run this workflow for each issue.

- Give each issue's worker its own git worktree (`isolation: "worktree"`), with its branch cut from the base branch. When the session assigns one branch, run the issues one after the other on it.
- Review each issue separately.
- Before asking me to merge, trial-merge the issue branches together and run the full checks on the result. This is done when the combined tree is green.

### Inside a Slice

When `project-workflow` runs the issue as part of a slice, the slice owns the branch, the PR and the Standards review, and CI runs the full checks on the PR of the slice. For the issue, these replace the steps below:

- **Commit.** Work on the slice branch. The issue is one commit, and its message starts with the issue ID. The commit makes the spec edits that the spec changes of the issue name. Fold each review fix into the commit of its issue (`git commit --fixup`, then a rebase with `--autosquash`).
- **Workers.** Workers run one at a time. Say in each brief that CI runs the full checks.
- **Stop.** When the issue must stop, comment on it and return to the slice. `project-workflow`, section "A question in the build", says what follows.
- **Checks** (step 4 of Plan and Initial Development). Run lint, typecheck, and the test files that the issue changes.
- **Review.** Spawn only the `spec-reviewer`, on the commit of the issue. The rounds are the same, and round 2 gets the commit again after the fixes are folded in.
- **Completion.** Move the issue to In Review when the PR of its slice opens. File the follow-ups, and report them to the slice.

## Sequential Workflow

### Plan and Initial Development

1. Start by understanding the issue, move it to In Progress, and dispatch Explore agents as necessary.
    - If the issue is already In Progress or In Review, read its Linear comments and check for an existing branch and PR, then resume from the matching step instead of starting over.
2. When you know the approach, post the plan as a Linear comment: the approach, the files it touches, who writes each part (you, or a worker with its task), and the **spec changes** of the issue. The step is done when the comment is posted.
    - Write the spec changes by `docs/conventions/spec-format.md`, section "Spec changes". When the issue description already has them, copy them.
    - Some issues need a **short proposal** at the start of the plan comment. The same document, section "Short proposal", says which issues and gives its form. Put each question of the proposal to me with `decision-rounds`.
3. Build as the plan says, yourself or with workers.
    - Multiple worker subagents can be used when they can finish their tasks in parallel and not know what the others are doing.
    - Parallel workers must touch disjoint files; if that isn't possible, run them sequentially or give each its own git worktree.
    - Parallel workers in the main checkout leave changes uncommitted and the parent commits.
4. Run the full test, lint, and typecheck suite on the combined branch. The step is done when testing is green and no tasks are open.

### Review

1. Review Subagents should always be used.
2. Open a Pull Request as a draft against the base branch if you have not already and update the Linear status to "In Review"
3. Round 1: spawn a `standards-reviewer` and a `spec-reviewer` in parallel, after every worker has stopped. A worker's test runs and the reviewers' checks share the CPU, and slow tests then time out. Each brief gives:
    - the diff refs (`<base>...<issue-branch>`) and the commit list;
    - the worktree path, if the branch lives in one;
    - the check results from the last step;
    - for the `spec-reviewer`, the full issue text: description, done-when, and decisions recorded in its comments; and the spec changes of the plan comment, with the spec sections that they name by file, heading and line range.
4. When a review subagent returns, decide which findings are real, which are out of scope, and which conflict with the original intent, then fix the real ones (section "Keep the Orchestrator Small" says who writes a fix) and rerun the checks.
5. After round 1:
    - No real findings: review is done.
    - Only minor findings with small, local fixes: fix them, rerun the checks, and say in the PR description that the round-1 fixes were not re-reviewed. Review is done.
    - A blocking finding, or a fix that is more than a small, local change: run round 2.
6. Round 2: send the same two reviewers the fix commit, the findings of round 1, and your triage of each one: fixed, or kept with its reason. Resume them when the session has a tool for that (`SendMessage`). If it has none, start the two agents again, and add the round-1 brief.
7. After round 2:
    - No real findings: review is done.
    - Real findings that are minor or have small, local fixes: fix them, rerun the checks, and say in the PR description that the round-2 fixes were not re-reviewed. Review is done.
    - A blocking finding whose fix is more than a small, local change: stop (see When to Stop).

### Completion

1. Write the PR description. Put the spec changes of each issue near the top. For a change to the UI, take the screenshots by the rules in `project-workflow`, section "Screenshots".
2. Wait for the CI run of the last push. Mark the PR as ready for merge only when its `ci-ok` check passes. A local run is not that proof (ORC-513).
3. Identify any follow-up tickets that may need to be created as a result of this session.
    - Create them in Linear linked to this issue.
4. Send the PR to me to review and approve.
