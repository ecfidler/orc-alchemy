# Coding standards

The `standards-reviewer` agent reads this file during review. It holds the
judgement rules that no automated check can apply. A rule that a linter or
a test can check belongs in that check, not here.

- **One home for shared code.** A helper or a control that two files need
  lives in one place. In a form, use the control from `@orc-alchemy/ui`
  (the Exports list in `packages/ui/README.md`) or the helper from
  `packages/app/src/components/builders/fields.tsx` before a local copy.
  The pickers are in `picker-fields.tsx` and the feature list is in
  `feature-fields.tsx`, next to it.
- **In the app, engine code lives in `packages/app/src/engine`.** Only
  that folder of the app imports an engine; a test file can import a type
  or test data from one. There are two: `@orc-alchemy/engine` builds the
  sheet and its play state for both editions, and `@pubdoor/dmv` serves
  the 2014 builder, the Inventory, the Compendium and the homebrew forms
  until the cutover ends (ORC-543). Code that reads or computes engine
  values for a component also goes in that folder.
- **A storage test compares the whole record.** When a change must keep a
  stored value the same, the test compares the full stored record with the
  expected record, not selected fields.
- **The spec changes in the same PR.** When a PR adds or changes a rule of
  behaviour or of look, it updates the spec in `docs/design/` that owns the
  rule.
- **No 5e words in `@orc-alchemy/ui`.** The package is generic. Rules terms
  stay in the app.
- **A test is a unit test unless it needs the browser.** A Playwright test
  is for a flow through more than one screen, for focus and keyboard
  behaviour, and for layout that jsdom cannot compute. A test of one
  component, of a text, or of a stored value is a Vitest test. Before you
  add a Playwright test, examine the unit tests for the same check.
- **No screenshot code in the repository.** A screenshot for a PR comes
  from a script outside the repository and goes to the project thread.
  `packages/app/src/e2e-rules.test.ts` enforces this rule.

## Lint rules

The Biome recommended rules are on (ORC-215). `biome.jsonc` turns some of
them off, and each of those rules has a comment that gives the reason.

- **A new `biome-ignore` names the rule and gives the reason.** Use it only
  where the rule is wrong for that line, for example an effect that runs
  on purpose only on some changes.
- **To turn a rule off, change `biome.jsonc` in the PR.** Write the reason
  in a comment above the rule, and say why in the PR body.

## Complexity, file length and unused code

Biome and Knip check these in CI (ORC-364). The limits are loose. New code
must stay below them.

- **Complexity.** A function that the complexity rule refuses is split. Do
  not add a new `biome-ignore` for this rule. The functions that were over
  the limit when the rule came have a `biome-ignore` comment that names
  ORC-364. When you change such a function, split it and remove the
  comment.
- **File length.** A TypeScript file has 600 lines at most (ORC-517). The
  Biome rule `noExcessiveLinesPerFile` refuses a longer file. Split the
  file. Do not raise the limit, and do not add a `biome-ignore-all` for
  this rule.
- **Unused code.** `bun run knip` refuses an unused file, an unused export
  and an unused dependency. An export that only its own file uses is
  permitted. Delete the unused code, or remove the `export`. A file that a
  tool loads by name, for example a page script that a spec bundles, goes
  in `entry` in `knip.json`. A dependency that Knip cannot see, for example
  one that only a CSS import uses, goes in `ignoreDependencies`. Give the
  reason in the PR body.
