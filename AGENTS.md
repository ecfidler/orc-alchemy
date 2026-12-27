# orc-alchemy

A Bun-workspaces monorepo that owns the TypeScript projects built on the
Dungeon Master's Vault rules engine. Alchemy 5e, the app, is one workspace
package; the exporter bookmarklet and the rules engine, Pubdoor-ts, are
siblings.

You are the owner and long-term maintainer of this codebase, and its design is up to you.

- **Linear says what to build next.** The specs in `docs/design/` say how
  the app behaves. The two plan sets that the project started with are
  retired (ORC-629). They are in the git history, in `docs/plan/` at commit
  `2a5b6809`. Do not follow them.
- **Data of Dungeon Master's Vault must keep working.**
  `docs/design/dmv-compatibility.md` has the forms of old packs and
  characters, and the content keys that never change. Read it before a
  change to the import, the export or a key.
- **The engine is Pubdoor-ts, `packages/engine`.** The old Clojure engine of
  the `ecfidler/orcpub` fork is Pubdoor-clj. Use these two names. "Pubdoor"
  alone most likely means Pubdoor-ts, but in texts from before 2026-12-27
  "PubDoor" is Pubdoor-clj (ORC-628).
- **Pubdoor-ts has both editions.**
  `docs/reports/2024-rules-support.md` §Decision records option E, the
  separate engine that came first for 2024. Read it before any work on rules
  editions, the `rules` tag, or 2024 content. `docs/kb/srd-5.2-rules-delta.md`
  holds the rules facts it relies on.
- **The spec of the 2024 rules** is `docs/design/2024-engine.md`, and the
  spec of their content is `docs/design/2024-content-format.md`. Linear
  project *2024 engine build*, in the initiative *Pubdoor-ts*, tracked the
  work.
- **The app runs 2014 on Pubdoor-ts** (`docs/design/2014-engine.md`).
  Pubdoor-clj, the npm package `@pubdoor/dmv`, is retired (ORC-243): do not
  add it back, and never import Clojure.
  `docs/reports/2014-engine-differences.md` records what changed on the
  sheet. A change to a file in `packages/engine/golden/2014/` is a change of
  the rules.
- **`fixtures/` is a permanent record** of what Pubdoor-clj gave, with
  the source commit and engine version in `fixtures/README.md`. Do not edit
  it.
- **Tracker:** Linear, workspace *Orc Alchemy*. A product (Alchemy 5e,
  Pubdoor-ts, Pubdoor-clj, Demiplane) is an initiative, and each feature is a
  project. `docs/agents/issue-tracker.md` gives the terms and the steps.
  Name the issue (`ORC-nn`) in each commit or PR.
- **`docs/` is an Open Knowledge Format (OKF) v0.2 bundle.** Each document
  has YAML frontmatter, and each directory has an `index.md`. Before you
  add, move, or change a document, read `docs/conventions/okf-profile.md`.
  After the change, run `bun run docs:check`. CI runs the same check.
- **Write PR bodies to the writing standard**, `docs/conventions/writing-standard.md`:
  ASD-STE100 Simplified Technical English at about 80 percent. Write docs,
  commit messages, and Linear issues in natural English (ORC-575).
- **Prototype pages come from the kit in `packages/app/prototypes/`**
  (ORC-548). It builds one HTML file from the real controls of the app.
  Read its `README.md` before a prototype ticket.
- **Specs follow `docs/conventions/spec-format.md`** (ORC-535). Read it
  before you write or change a spec in `docs/design/`, and before you
  write the spec changes or the proposal of an issue.

## Layout

```
package.json             private root; workspaces: packages/*, tools/*
AGENTS.md                this file: the rules for each agent tool (ORC-420)
CLAUDE.md                imports AGENTS.md and adds the rules for Claude Code alone
.agents/skills.json      points Antigravity to .claude/skills (ORC-440)
tsconfig.base.json       shared compiler options; each package extends it
docs/                    OKF bundle: design specs, reports, kb, conventions, guides
biome.jsonc              formatter and linter config (ORC-213, rules ORC-215)
knip.json                the check for unused files, exports and dependencies (ORC-364)
PRODUCT.md               product record that the Impeccable skill reads (ORC-260)
DESIGN.md                the short map of the design tokens and rules for the Impeccable skill, derived from docs/design/theme.md (ORC-260, ORC-492)
scripts/okf-check.ts     the docs bundle check
scripts/linear-archive.ts  archives closed Linear issues (ORC-292)
fixtures/                the record of the answers of Pubdoor-clj, from the fork
packages/app/            Alchemy 5e (ORC-91); prototypes/ holds the prototype kit (ORC-548)
packages/ui/             @orc-alchemy/ui: theme and controls (ORC-155)
packages/engine/         @orc-alchemy/engine, Pubdoor-ts: the 2014 and 2024 rules (specs: docs/design/2014-engine.md, 2024-engine.md)
tools/exporter-bookmarklet/  M5
```

Run `bun install` once from the root. Each package owns its dependencies
and scripts. From the root, `bun run format` formats the code and sorts
the imports, and `bun run lint` is the check that CI runs. `bun run knip`
finds unused files, exports and dependencies. CI runs it too. `bun install`
also installs a pre-commit hook (`.husky/pre-commit`) that runs Biome on
the staged files and stages its fixes. The commit-msg hook
(`.husky/commit-msg`) refuses a commit on a branch when its message names
no `ORC-nn` issue.

## Agent skills

The skills are in `.claude/skills/`, and the agent definitions are in
`.claude/agents/`. Claude Code reads only those paths, thus the folders keep
their names. In Antigravity, `.agents/skills.json` loads `.claude/skills/`.
Each skill is a folder with a `SKILL.md` file. An agent tool that does not
load the skills can read that file by its path. A name with a slash, for
example `/impeccable document`, is a command of a skill.

The skills in `.claude/skills/` other than `antigravity`,
`decision-rounds`, `impeccable`, `linear-cleanup`, `linear-issue-workflow`
and `project-workflow` are copies of [mattpocock/skills](https://github.com/mattpocock/skills) at tag `v1.3.2`
(ORC-259). Do not edit the copies. To update them, copy the folders under
`skills/engineering/` and `skills/productivity/` from a newer tag.

`.claude/skills/impeccable/` and the `.claude/agents/impeccable-*.md` files
are a copy of the Claude Code build of
[pbakaus/impeccable](https://github.com/pbakaus/impeccable) at tag
`skill-v4.13.11` (ORC-260, ORC-483). Do not edit the copy. To update it, copy
`.claude/skills/impeccable/` and the `.claude/agents/impeccable-*.md` files
from a newer `skill-v*` tag. Do not replace the other files in
`.claude/agents/`. The skill is for design work on `packages/app` and
`packages/ui`. On its first use on a machine, its launcher downloads the
detector binary from the GitHub releases of that repository and checks the
SHA-256 digest.

`DESIGN.md`, `.impeccable/design-full.md` and `.impeccable/design.json` are
derived files. `DESIGN.md` is a short map (ORC-492). The full text is in
`.impeccable/design-full.md`.
`.claude/skills/impeccable/scripts/impeccable design-lookup <term>` gives the
part or the token of the full text whose name has the term. The authority
for the look of the app is `docs/design/theme.md`, and `theme.md` wins over
the derived files. `docs/design/page-rules.md` holds the design rules that
each page shares (ORC-515). `docs/design/ui-text.md` holds the rules for
labels and other user-facing text (ORC-573). Read them before design work on
a page, before you write or change a text of the app, and before a design
question to the owner: a rule there is not a question.

After a change to `theme.md` or to the tokens in `packages/ui`, write the
three derived files again with these steps. This is the only way to change
them.

1. `git mv -f .impeccable/design-full.md DESIGN.md`. `DESIGN.md` is then the
   full file.
2. Run `/impeccable document` as a refresh. It writes `DESIGN.md` and
   `.impeccable/design.json`.
3. Run `/impeccable doctor`. Correct the cause of each finding with an id
   that starts with `design-md-`, but not `design-md-sprawl`, which step 4
   removes.
4. Run `.claude/skills/impeccable/scripts/impeccable design-compact --write`.
   It moves the full file to `.impeccable/design-full.md` and writes the map.

The work is done when one commit holds the three files.

`/impeccable doctor` examines `DESIGN.md` only, thus step 3 comes before the
map: after step 4 it examines the map and not the full text. It compares
`DESIGN.md` with the code in two ways only. It reports a path in `DESIGN.md`
that does not exist. It reports a color in `DESIGN.md` that no token file
holds. It does not examine `theme.md`.

`.impeccable/config.json` holds the detector ignores of the project. It also
turns off the telemetry of Impeccable for the project (ORC-483).

`.claude/skills/decision-rounds/` belongs to this project (ORC-261). The
folder also holds the source of the round page, an Artifact.

`.claude/skills/linear-cleanup/` belongs to this project (ORC-292).

`.claude/skills/antigravity/` belongs to this project (ORC-441, Claude Code
only). It gives a task to Google Antigravity through its headless CLI,
`agy -p`, which runs only on the machine of the owner.

`.agents/skills.json` gives Antigravity the skills in `.claude/skills/`,
without the `antigravity` skill.

### Issue tracker

Issues live in Linear, team "Orc Alchemy", accessed via the Linear MCP tools. See `docs/agents/issue-tracker.md`.

### Triage labels

Default five-role vocabulary; the labels already exist in Linear. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` + `docs/adr/` at the repo root. See `docs/agents/domain.md`.
