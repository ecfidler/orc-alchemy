# orc-alchemy

Bun-workspaces monorepo for Alchemy 5e and the other TypeScript projects
built on the 5e rules. The app has one rules engine, **Pubdoor-ts**, in
`packages/engine` (`@orc-alchemy/engine`). It replaced **Pubdoor-clj**, the
Clojure engine of Dungeon Master's Vault, published as
[`@pubdoor/dmv`](https://www.npmjs.com/package/@pubdoor/dmv), which is
retired (ORC-243).

```bash
bun install
```

- `docs/`: the design specs, the reports and the guides
- `fixtures/`: the record of the answers of Pubdoor-clj, from `ecfidler/orcpub`
- `packages/`, `tools/`: workspace packages

See `AGENTS.md` for the working rules.
