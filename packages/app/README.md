# Alchemy 5e

The app. Vite, React 18, TypeScript, react-router, TanStack Query, Zustand,
Tailwind, and the theme and controls of `@orc-alchemy/ui` (`packages/ui`).

```bash
bun run dev        # dev server
bun run typecheck
bun run test       # vitest
bun run e2e        # Playwright (Chromium); builds and serves on :4173
```

Use `bun run test`, not `bun test`, which runs Bun's own test runner.

- **Client state is Zustand**, not Redux Toolkit: Plan Set 1 doc 04 allows
  either, and Zustand needs less boilerplate.
- **react-router is pinned to v7**: v8 requires React 19.
- **The theme comes from `@orc-alchemy/ui`.** `src/index.css` imports its
  `theme.css` after Tailwind. The spec is `docs/design/theme.md`.

`src/` layout: `engine/` (the wrapper of the engine), `state/`, `routes/`,
`components/`, `storage/`. `@orc-alchemy/engine` serves all of a
character: the builder, the sheet, the Inventory and the stored form. It also
serves the Compendium, the homebrew forms, and the import and export of
homebrew packs. `src/engine/engine-2014.ts` loads its 2014 rules.

The beta on Cloudflare Pages deploys from `main`, and each pull request gets
a preview: see `docs/operations/beta-deploy.md` (ORC-293).
