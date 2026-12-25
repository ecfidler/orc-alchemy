# orc-alchemy

Bun-workspaces monorepo for Alchemy 5e and the other TypeScript projects
built on the 5e rules. The app has one engine, `packages/engine`
(`@orc-alchemy/engine`). [`@pubdoor/dmv`](https://www.npmjs.com/package/@pubdoor/dmv),
the old engine, is only the test oracle until ORC-243, and the exporter
bookmarklet uses it.

```bash
bun install
```

- `docs/plan/`: the plan
- `fixtures/`: engine fixtures snapshot from `ecfidler/orcpub`
- `packages/`, `tools/`: workspace packages

See `AGENTS.md` for the working rules.
