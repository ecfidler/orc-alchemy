---
name: "project-workflow"
description: "Run a Linear project to done: order its issues, build them in slices of stacked PRs, close the project, then take my feedback on the finished feature. Use when asked to work on, finish, or pick up a project or one of its milestones (e.g. Spells panel, or an older name such as M9 or E1), or when I give notes on a finished feature."
disable-model-invocation: false
version: "0.11.0"
---

Each issue goes through `linear-issue-workflow`. This skill owns what sits around it: the **run plan**, the **slices**, closing the project, and the **feedback stage**.

A **slice** is one to four issues that go in one PR, most often two to four. The PRs are stacked, and the work does not wait for a merge (ORC-291).

## 1. Orient

A project is one feature, and a milestone is a stage inside it. `docs/agents/issue-tracker.md`, section "Products, projects and milestones", gives the terms. Find the Linear project by its name. A project from before 2026-11-20 can have a number in its name or summary, for example "M9 — Homebrew forms": if the name is not found, search the projects for a part of the name.

Read the Linear project and every open issue in it with its comments and relations, the project's **proof**, and the record of an earlier run if one exists: the file of the Linear project in project memory, or its handoff in `.handoffs/` or in my first message (section "Handoff"). That record wins on state and order. The proof is the project's row in `docs/plan/06-milestones-and-risks.md`, which names it a milestone; when it has no row, the proof is the spec in `docs/design/` that the issues name. When I name one milestone of the project, run only the issues of that milestone.

When the record says that the project is in the feedback stage, or when I give notes on a finished feature or ask for its feedback, look for the open issue "Feedback: <project name>" in the upkeep projects:

- If the build is on `main` and the Linear project is not Completed, finish section 5 first.
- If the feedback issue is open, go to section 6. The other issues of the project can be in the archive. If there are no notes yet, give me the link to the issue and stop.
- If the project is Completed and has no open feedback issue, the feedback stage is over or was left out. Each note is then an issue of its own in the upkeep project.

Issues of Pubdoor-clj, the old Clojure engine, are worked in `ecfidler/orcpub`, outside the slices. An issue of Pubdoor-ts (`packages/engine`) is a normal issue of a slice. At the start of the run, ask the project chat (the `message_coordinator` tool), or me in a session that has no thread, for a separate thread for each Pubdoor-clj issue. While that thread works, run the issues that do not wait on it. The Pubdoor-clj build runs in a cloud thread. So do the fixture scripts and the engine tests, through `scripts/oracle-env.sh` in the fork, which does not need `lein`.

All other work runs in a cloud thread, and a page design pass is such work (ORC-513). Ask for a Remote Control thread only for work that needs my machine: `lein`, an npm publish, the Linear archive script, or the live mode of Impeccable when I ask for it. When that work is done, stop Remote Control in that thread.

Done when you can name every open issue, its blockers, and its repo.

## 2. Plan the Run

- Order by blocking relations. The **finish line** (the issue the others block, ex. a publish) goes last; a decision-only issue goes first when later issues test against its outcome.
- Cut the order into slices. A slice ends at a state that I can try in the app, or, for work with no UI, at a state that passes the full checks without the later issues. Issues go in the same slice when they change the same files, or when one's done-when runs through the other's test. A large issue is a slice of one.
- Propose moving out an issue that says it can slip and that nothing in the project waits on. Move it on my word.
- The last line of the run plan is the close of the project with its feedback issue (section 5). It comes after the finish line. For a project that changes nothing that I can use in the app, ex. a CI project, propose to leave the feedback issue out. Leave it out on my word.

Done when the run plan (order, the slices with the state each ends at, the feedback issue or the proposal to leave it out, proposed moves) is posted in the thread. Start the first slice at once.

## 3. Run Each Slice

The base branch is the project branch (`<kebab-name>`) when one exists, else the repo's default branch.

1. **Branch.** The slice uses the branch the session assigns. For the first slice, cut it from the base branch. For a later slice, cut it from the branch of the slice before. When one thread runs more than one slice, each later slice gets `<session-branch>-<first issue id>` (ex. `claude/project-thread-k15ffd-orc-289`).
2. **Build.** Run `linear-issue-workflow` on each issue in order, one at a time, in its "Inside a Slice" form. `linear-issue-workflow`, section "Keep the Orchestrator Small", says when a `worker` writes the code.
3. **Check.** Run lint, typecheck, and the test files that the slice changes. CI runs the full suite on the PR of the slice.
4. **Review.** Open the draft PR against the branch of the slice before (the first slice: the base branch). Name every issue ID of the slice in the title. Run one `standards-reviewer` on the diff of the slice, with the rounds of `linear-issue-workflow`, section "Review".
5. **Hand over.** Write the PR description, with the spec changes of each issue near the top (`docs/conventions/spec-format.md`). Then mark the PR ready by the rule of `linear-issue-workflow`, section "Completion", step 2: only when the `ci-ok` check of the last push passes. Then send me one message with:
    - the PR;
    - what to know before merging: plan numbers that proved wrong, scope that moved, each spec change that is not "None", follow-ups filed, and each issue that waits on a question;
    - when the slice changes the UI, its screenshots (section "Screenshots") and a short list of things to try in the app.
6. Start the next slice at once, in a new thread (section "A new thread for each slice"). Under a merge gate, wait for the merge first. Between PRs, progress goes only on the progress checklist of the thread, or on the to-do list of a session that has no thread.

### A new thread for each slice

Each call reads the full context of the thread again, and one thread that runs every slice grows to more than 300K tokens (ORC-406). So each slice gets its own thread.

1. After the hand-over of a slice, write the record of the run: the run state in a project thread (section "Run State"), or the handoff in a session that has no thread (section "Handoff").
2. In a project thread, ask the project chat for a new thread for the next slice (the `message_coordinator` tool). In a session that has no thread, ask me to start a new session. In each case, give the name of the Linear project, the number of the slice, and the path of the record.
3. The new thread reads the record and section 1, then starts at section 3 with its slice.
4. The thread of a slice stays open for that slice only: its CI, its review fixes and my questions about its PR. It does not start the next slice. The thread of the last slice continues with sections 4 and 5, and with section 6 if I give my notes there.

When I ask for the full run in one thread, do that. Then ask me to compact the context after each hand-over.

### The merge

I merge the slice PRs one time, as a GitHub stack (ORC-359, ORC-365). PRs that point at each other's branches are not a stack until I make one. A thread cannot make it, because its GitHub access has no stack call. So:

1. In the hand-over of the last slice, ask me to select "create a stack" on the PRs in GitHub, and then "merge as a stack" from the top PR.
2. GitHub then lands each PR of the stack on the base branch in one operation.

A squash-merge of the top PR without a stack merges it only into the branch of the slice below, and the base branch does not change.

- CI runs on each PR. Drive the CI of each slice green as soon as its PR is open, and again after each push. Do not wait for a merge.
- A fix to a slice goes on the branch of that slice. Then rebase each slice above it onto the slice below it (`git rebase --onto <slice below> <old tip of the slice below>`), and push each one with `--force-with-lease`. A thread rebases only its own branch: after the push of a fix, send the old tip and the new tip to the thread of the slice above (the `message_thread` tool, or through me in a session that has no thread), which rebases its branch and does the same for the slice above it.
- If I merge only a part of the stack, GitHub rebases the PRs that remain and points the lowest at the base branch. Do not rebase them or change a base by hand after a merge. Do these steps:
    1. Run `git fetch`.
    2. Move each local branch to its remote branch.
    3. Cherry-pick the work that you did not push.
- If a merge lands only a part of the stack, ask me to make the PRs that remain a stack and merge them as a stack. Check that the base branch has the commit of each slice.

### Screenshots

- Light mode only, at desktop width only.
- Add a shot at 390 px only for an issue that changes the phone layout. Add a dark shot only for an issue that changes theme colors.
- One shot for each state that the issue adds or changes. No shot of a state that an earlier slice showed.
- Take the shots at the head of the slice, after the last review fix.
- Take a shot of a control of `packages/ui` alone from its section of the gallery, `/dev/ui#<section id>` (ORC-417).
- Do not commit the test or script that takes the shots, and do not commit the images. Save the images in the project files and attach them in the thread.

### A question in the build

1. Put the question to me with `decision-rounds`.
2. Set the issue aside, with each issue that depends on it. Take its commit off the slice branch and keep it on `<slice branch>-<issue id>-wip`. Comment on the issue with the question; it stays In Progress.
3. Move those issues to a later slice, and say in the thread which issues wait.
4. Continue with the other issues. If the slice no longer ends at a state that I can try, say so in the hand-over.

When no issue is free, stop.

### Merge gate

When I ask for a merge gate, each issue is a slice of one, and the next issue starts after I merge the current PR.

Done when every issue of the run plan is Done in Linear.

## 4. Check the Build

1. If the base is a project branch, open the PR of the project branch into `main` and drive its CI green. Ask me to merge it.
2. Check the proof claim by claim, naming the test that covers each. When the proof is a spec, match each scenario of the spec (`docs/conventions/spec-format.md`, section "Scenarios") to a test. Report any claim or scenario with no test.
3. If the finish-line issue asks for an exit report, post it there.

Done when the build is on `main` and the proof check is posted in the thread.

## 5. Close the Project

The project closes when its build is merged. It does not wait for my feedback (ORC-580). If the run covered only one milestone and another milestone has open issues, do not close the project: write the record and stop.

1. **Create the feedback issue**, unless the run plan leaves it out. It goes in the upkeep project of the product (`docs/agents/issue-tracker.md`, section "Put an issue in a project"), with the title "Feedback: <project name>", the label Improvement and the state Todo, assigned to me. The description gives:
    - the Linear project, the spec in `docs/design/`, the PR of each slice, and where the record of the run is;
    - the beta URL (`docs/operations/beta-deploy.md`);
    - the things to try, from the hand-over of each slice;
    - how to send the notes: in a thread that names the issue, or as comments on the issue.
2. **Update the record of the run** (section "Run State" or "Handoff") with the decisions, the feedback issue and the stage: feedback, or done when there is no feedback issue. Make an issue in the upkeep project for each follow-up that has none. In project memory, cut the line of the project in the memory index to one sentence with a pointer to its file.
3. **Close the Linear project** with the steps in `docs/agents/issue-tracker.md`, section "Close a project".
4. **Tell me** in one message that the project is closed, with the link to the feedback issue and the things to try. Then stop, and do not ask for the notes again.

Done when the Linear project is Completed and I have that message.

## 6. Take Feedback

I use the finished feature for some days or weeks, with my own data and with test data. Then I give notes, in the thread of the last slice or in a new one, and the notes become one PR of small commits (ORC-403). The Linear project stays Completed: all the work of this stage is on the feedback issue.

1. **Record the notes.** Read the feedback issue with its comments, because a note can be in a comment. Write the notes into the description of the feedback issue as a numbered list, in my words. Under each note that changes what a spec says, add its spec changes (`docs/conventions/spec-format.md`, section "Spec changes"). The list is the spec of the stage. Move the issue to In Progress.
2. **Sort the notes.** A note is a small change when it changes how a part of the app looks or behaves and needs no new decision.
    - Build each small change in the PR of the stage (step 3).
    - A larger note, ex. a new feature or a change to a decision in the spec, gets its own issue in the upkeep project. Propose the move, and make it on my word.
    - For a note that is not clear, ask with `decision-rounds`. Continue with the other notes. If the note has no answer at the hand-over, say so there, and build it on the same PR when I answer.
3. **Build.** Work on the branch the session assigns, cut from `main`. Group the notes that change the same files, and build the groups one at a time. `linear-issue-workflow`, section "Keep the Orchestrator Small", says when a `worker` writes the code. Each note is one commit. Its message starts with the ID of the feedback issue and says what the note changes. When a note changes what the spec in `docs/design/` says, change the spec in the same commit, as the spec changes of the note say. Then run the checks of a slice (section 3, step 3).
4. **Review and hand over.** Open one draft PR against `main`, with the ID of the feedback issue in the title. Run a `spec-reviewer` with the numbered notes and their spec changes as the spec, and a `standards-reviewer`, with the rounds of `linear-issue-workflow`, section "Review". Fold each review fix into the commit of its note. Then hand over as for a slice (section 3, step 5). Add a list of each note with its commit, and each note that moved out. Take one screenshot for each note that changes the look.
5. **More notes.** While the PR is open, a new note is a new line in the issue and a new commit on the PR. After the merge, a new note goes in the upkeep project.
6. **End the stage.** When the PR is merged, or when I say that I have no notes, set the feedback issue to Done. With no notes, comment on it that there were none. Then set the stage in the record of the run to done, and add the decisions from the notes.

Done when the feedback issue is Done and the record says so.

## Run State

In a project thread, keep the run state in project memory: one file for the Linear project. The memory index gets one sentence for the project with a pointer to that file, written one time. State, PR numbers and dates go in the file, not in the index (ORC-513). The file holds the run plan, the branch and PR of each slice, the next slice with its issues, the `-wip` branch of each issue that waits on a question, the stage of the run (build, feedback or done), the feedback issue, and the open decisions, under 4 KB. Write it at each hand-over: the thread of the next slice starts from it. Per-issue detail goes in the PR description and the Linear issue, where it does not fill the file.

## Handoff

A session that is not a project thread keeps the record of the run in a handoff, at each hand-over and when it stops. A handoff is ephemeral (ORC-445): it lives until the next session has used it, and it is never committed.

- Write it at `.handoffs/<project-branch>.md` in the main checkout, not in a worker worktree.
- Give the state of the run, the next step, the open decisions and the traps. Give a path or a link for what Linear, a PR or a doc already records, and do not copy it.
- In a local checkout, tell me the path. In a checkout that ends with the session, such as a cloud session, also put the full handoff in your last message, so that I can paste it into the first message of the next session.
- The session that reads a handoff deletes the file when it writes its own record of the run, or when the feedback issue is Done. For a project with no feedback issue, it deletes the file when the project closes.
