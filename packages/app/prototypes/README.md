# Prototype kit

The kit makes a prototype page from the real controls of the app (ORC-548). A prototype is a small React app that
uses `@orc-alchemy/ui`, `theme.css`, Tailwind and the app's own CSS. The build makes one self-contained HTML file.
You can publish that file as an Artifact, or open it from the disk.

Use the kit for each prototype ticket that asks how a page looks or works. The owner wants one prototype page for
each ticket, not a Design canvas.

## Start a prototype

1. Copy `sample/` to `prototypes/<name>/`. Use a short name in lowercase, for example `orc-560-rest-dialog`.
2. In `index.html`, change the `<title>` and the `claude:search` text. The search text says what the page shows, in
   two to four sentences.
3. In `main.tsx`, change the definition: `ticket`, `title`, `slug` (the folder name), `question` and `groups`.
4. Write the variants. Import the controls from `@orc-alchemy/ui`, as the app does. Import app components from
   `../../src/...` when a variant shows a part of the app.

```sh
bun run proto:dev <name>     # serve the prototype, with hot reload
bun run proto <name>         # write prototypes/dist/<name>.html
bun run proto:check <name>   # check each variant at 1280px and 390px, and the Phone view
```

Run the commands in `packages/app`. `prototypes/dist/` is not in git. The scripts run in Node 22.18 or later (CI
uses Node 24), because Vite 8 does not load in Bun 1.0.14, the Bun version of the lockfile.

## The definition

```tsx
const definition: PrototypeDefinition = {
  ticket: "ORC-560",
  title: "Rest dialog",
  slug: "orc-560-rest-dialog",
  question: "How does the player take a short rest?",
  groups: [
    { label: "Now", variants: [{ id: "today", label: "Today", today: true, render: () => <Today /> }] },
    { label: "Place", variants: [{ id: "a", label: "A: in the header", note: "...", render: () => <InHeader /> }] },
  ],
};
mountPrototype(definition);
```

- **Groups** are the rows of buttons in the prototype bar, for example "Place" and "Preview".
- **`id`** is the URL hash of the variant (`#a`). Use letters, digits and single hyphens.
- **`today: true`** marks the variant that shows the app as it is now. Add a Today variant when the ticket changes a
  page that exists. If you can, render the real app component in it.
- **`note`** shows under the bar. Say what the variant changes and what to look at.
- **`states`** gives named start states that a link can open. With `states: { open: { dialog: true } }`, the link
  `#a--open` opens variant `a` with the dialog open. The Artifact passes only a plain `#name`, so the state name
  follows two hyphens.

## State

Keep the state of a variant with `useProtoState(key, initial)` in place of `useState`. The value must be plain JSON.
The kit then does these things with it:

- A switch to another variant and back keeps the state.
- A reload keeps it. In an Artifact, a new version also keeps it. The view (Desktop or Phone) is kept too.
- The Phone view starts with it, and gives back each change.
- "Start again" clears it, or sets the named start state again.
- "Note on this variant" sends it with the note.

`useState` still works for a value that need not last, for example the focus of a menu.

## The prototype bar

The bar is navy and uses the system font, so it does not look like a part of the design.

- **Light or Dark.** The page opens in Light at each load. The Artifact viewer sets `data-theme` to follow claude.ai,
  and the kit sets it back.
- **Desktop or Phone.** Phone shows the variant in a frame 390px wide. In the frame, the viewport is 390px, so the
  breakpoints of the app apply. In a window narrower than 720px, the switch goes, because the window is a phone.
- **Note on this variant.** The note goes to the Claude thread that watches the Artifact, as a comment, with the
  variant, the theme, the view and the state. Outside an Artifact, the note goes to the clipboard.

The bar and the notes are outside the app root. Thus a modal dialog of a variant does not cover them.

## Decision round

A prototype page can hold the decision round of its ticket (ORC-549). The owner then sees the variants and answers the
questions on one page. The **Questions** panel is at the right of the page. It has the same questions, answers and
Send as the Decision Rounds page (`.claude/skills/decision-rounds/`), and the answers have the same shape.

- A question with `texts` (ORC-550) lists texts to approve, one row each, with Approve, Change and Remove. A text with
  `variant` gets a link to the variant that shows it.
- An option with `variant: "<id>"` gets a link that shows that variant. A question about variants with no options of
  their own, for example an open question, takes `variants: ["<id>", ...]`.
- The panel floats over the page at the bottom right. It is expanded while a round is not sent. A click on its head
  collapses it to the head, and a second click expands it. In a window narrower than 1100px, a link to a variant
  collapses it.
- The viewer can make the panel larger: drag its left edge, its top edge or the corner between them, or click
  "Larger" for the size of the window. The browser keeps the size.
- `proto:check` fails when a link names a variant that is not there, and checks that the panel opens.

A round comes from one of two places:

- **The database of the Artifact.** Write the round to collection `rounds`, document id `<ticket>-round-<n>`, with the
  shape of the Decision Rounds page plus the `variant` links. The page shows it at once, with no new version. This is
  the usual way, because the round comes after the variants are drawn.
- **The definition.** `rounds: [...]` in the definition, for a sample or a page with no database. A round in the
  database replaces a round of the definition with the same id.

The answers go to `answers/<round id>` in the database of the Artifact, and to the browser storage. Send writes them,
then posts the comment "Round `<id>` is answered" to the thread that watches the Artifact. Outside an Artifact, the
summary goes to the clipboard.

## Publish

1. `bun run proto <name>`, then `bun run proto:check <name>`. The check takes no screenshot, because screenshot code
   stays out of the repository (CODING_STANDARDS.md). To look at a variant, take a screenshot with a script outside
   the repository, or check the Artifact.
2. Copy the file to the project files, next to the other files of the ticket.
3. Publish it with `publish_files` (`as: index.html`).
4. Give the page its capabilities: `declare_capabilities` with `{ "comments": {}, "db": {} }`. Without `comments`, a note
   goes to the clipboard. Without `db`, the page has only the rounds of the definition, and the answers stay in one
   browser.
5. Watch the Artifact, so that a note or a sent round wakes the thread.

The file is about 800 KB. The Latin subset of the fonts is in it; a rare letter shows in the fallback font.

## Limits

- A prototype is throwaway code. Do not import it from `src/`.
- The check opens the file from the disk. It cannot send a note.
- The build stops if the script holds both `<!--` and `<script`, because such a script cannot go inline safely.
- A variant that fails shows its error in its place. The bar and the other variants still work.
