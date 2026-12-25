# orc-alchemy

Bun-workspaces monorepo for Alchemy 5e and the other TypeScript projects
built on the 5e rules engines. `packages/engine` (`@orc-alchemy/engine`) serves
the characters. [`@pubdoor/dmv`](https://www.npmjs.com/package/@pubdoor/dmv)
serves only the Compendium and the homebrew forms, until part 3 of the cutover
(ORC-543).

```bash
bun install
```

- `docs/plan/`: the plan
- `fixtures/`: engine fixtures snapshot from `ecfidler/orcpub`
- `packages/`, `tools/`: workspace packages

See `AGENTS.md` for the working rules.
