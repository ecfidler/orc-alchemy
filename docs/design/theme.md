---
type: Reference
title: Theme spec
description: The settled look of Alchemy 5e for M8 - tokens, type, light and dark, the shared UI package, controls, paper patterns, notes, the app shell, the title of the browser tab, Home, the Characters page, Preferences, the Not found page, a page that fails to load, and the character sheet (layout F).
tags: [design, theme]
status: stable
generated: { by: claude-code/agent, at: 2027-01-02T04:00:35Z }
resource: https://linear.app/orc-alchemy/issue/ORC-102/map-settle-the-app-theme
sources:
  - id: orc-102
    resource: https://linear.app/orc-alchemy/issue/ORC-102/map-settle-the-app-theme
    title: "Map: settle the app theme (the decisions index)"
  - id: theme-notes
    resource: https://linear.app/orc-alchemy/document/alchemy-theme-notes-ef04deb34a0a
    title: Alchemy Theme Notes (Ethan)
---

# Purpose

This document is the theme spec for M8 — Theme. The M8 build tickets in
Linear build what it describes. It collects the decisions of the map
[Map: settle the app theme](https://linear.app/orc-alchemy/issue/ORC-102/map-settle-the-app-theme).[^orc-102]
Each decision is in full in the resolution comment of its Linear ticket.
This document gives the values and rules that a builder needs.

When this document and a prototype disagree, this document wins. When this
document says nothing, use the prototype.

## Prototypes

The prototypes are throwaway HTML. Use them as the visual reference for
sizes, spacing and CSS. Copies are in [`prototypes/`](prototypes/). Open a
file in a browser.

| Prototype | File | Artifact | Use this view |
|---|---|---|---|
| Palette | [orc-144-palette-prototype.html](prototypes/orc-144-palette-prototype.html) | [Alchemy Palette Swatches](https://claude.ai/artifact/ESwYfMN2qURiqBNCuTe5sZ) | Variant C, "Highlighter" |
| Character sheet | [orc-145-sheet-prototype.html](prototypes/orc-145-sheet-prototype.html) | [Alchemy Sheet Layouts](https://claude.ai/artifact/394mSv1c8D6qJY7jjsFPav) | Layout F (the bar button switches between the paladin 5 and cleric 9 examples) |
| Stuck note and use bubble | [orc-146-marks-prototype.html](prototypes/orc-146-marks-prototype.html) | [Alchemy Sheet Marks](https://claude.ai/artifact/E2xXzitQ9JoXw7VutfQLS2) | Note A, bubble D |
| App shell | [orc-147-shell-prototype.html](prototypes/orc-147-shell-prototype.html) | [Alchemy App Shell](https://claude.ai/artifact/46sfqc3KY9SqxHbZr8Kgx7) | Shell C, "Binder" |
| Home page | [orc-150-landing-prototype.html](prototypes/orc-150-landing-prototype.html) | [Alchemy Landing Page](https://claude.ai/artifact/3qz3VfuLZNxQFXZu1v9VJU) | Variant C |

The Artifacts need a claude.ai sign-in. The copies here do not.

Where two prototypes give different values for one token, the later
decision wins. For example, `--note-shadow` comes from the shell prototype
(ORC-147), not from the ORC-146 prototype.

# The motif

The motif is **Paper**.[^theme-notes] The app must feel like a physical
character sheet, but it does not copy paper literally. Graphite-dark text on
a slightly yellow off-white page, bold marker accents, a yellow note for
things the user must act on, and a subtle grain. The paper is a page from a
notebook: it has dots, and the boxes of the character sheet are cut out and
laid on it. The [Notebook look spec](notebook.md) has the rules of that look.

# Tokens

All colors are **role tokens**: the name says what the color does, not what
it looks like. The package declares the raw values as CSS variables on
`:root` and maps them to Tailwind utilities with `@theme inline` (see
[Light and dark](#light-and-dark)). The package's own components use only
role tokens.

## Palette

The contrast target is WCAG 2.2 AA: 4.5 : 1 for text, 3 : 1 for field
borders and marks. Every text pair passes in both modes.

| Token | Role | Light | Dark | Contrast on page (light / dark) |
|---|---|---|---|---|
| `--paper` | Page | #FFFCF5 | #000000 | — |
| `--paper-raised` | Raised boxes (stat boxes) | #FFFFFF | #0A0A0A | — |
| `--ink` | Body text | #222222 | #FFFFFF | 15.53 / 21.00 |
| `--ink-muted` | Labels, secondary text, the max of a current / max pair | #595959 | #ADADAD | 6.84 / 9.36 |
| `--rule` | Hairlines (decoration only) | #E3DECE | #222222 | — |
| `--rule-strong` | Box borders and disabled field borders (an active field's border is `--ink`) | #8A8578 | #6B6B6B | 3.59 / 3.94 |
| `--danger` | Errors, "failed" (red) | #C2271D | #FF5C52 | 5.69 / 6.90 |
| `--success` | Saved, death-save successes (green) | #1F7A3A | #4ED07A | 5.25 / 10.63 |
| `--info` | Use bubbles, focus ring (blue). Links stay `--ink` with an underline (Ethan, ORC-170) | #1E5FB4 | #5EA2FF | 6.12 / 8.09 |
| `--warning` | Warning text (yellow) | #7F6200 | #FFD93D | 5.62 / 15.24 |
| `--caution` | A bad mark that is not an error, for example death-save failures (orange) | #B85A00 | #FF9A3D | 4.55 / 9.94 |
| `--note` | Stuck note and alert note fill (yellow) | #FFE45C | #FFE45C | — |
| `--note-red` | Alert note fill, "failed" | #FFB3A8 | #FF9C8F | — |
| `--note-blue` | Alert note fill, information | #A9CCFF | #9CC4FF | — |
| `--note-ink` | Text on any note | #222222 | #000000 | 12.50 / 16.50 on `--note` |
| `--note-shadow` | Note shadow | rgba(60, 45, 0, .20) | rgba(255, 255, 255, .10) | — |
| `--margin-rule` | The shell's red margin rule | #C2271D | #FF5C52 | — |
| `--flag-yellow` | Characters tab | #FFE45C | #FFE45C | — |
| `--flag-blue` | Import tab | #7FB6FF | #7FB6FF | — |
| `--flag-green` | My Content tab | #7EE08F | #7EE08F | — |
| `--flag-orange` | Preferences tab | #FFAE5C | #FFAE5C | — |
| `--flag-purple` | Compendium tab (ORC-391) | #C9A6FF | #C9A6FF | — |
| `--flag-ink` | Text on a flag tab | #222222 | #000000 | — |
| `--stain` | Mug stain ring | #8C5A2B | #C8915A | — |
| `--stain-wash` | Mug stain fill | #A87442 | #C8915A | — |
| `--stain-op` | Mug stain opacity | .55 | .62 | — |
| `--desk` | The window outside the shell on a wide screen (ORC-428) | #ECE5D8 | #141414 | — |
| `--dots` | The dots of the page (decoration only, ORC-644) | #B9CFE2 | #24303B | — |

The accent meanings are provisional. Ethan can change them later. Red is
never a tab color, so red always means "failed".

The 13 **accent colors** (ORC-646) are not tokens. A character has one of
them, and its tape has that color. Each one has four values, the same in
light and in dark mode, in `ACCENT_COLORS` of the package. The table is in
[Notebook look § The colors](notebook.md#the-colors). The sticker, the
highlighter and the scribble of a spent circle have the accent color too
(ORC-647).

## Derived tokens

| Token | Value |
|---|---|
| `--panel` | `color-mix(in srgb, var(--ink) 6%, var(--paper))` (the shaded panel) |
| `--bubble` | `color-mix(in srgb, var(--info) 12%, var(--paper-raised))`; dark 18% |
| `--note-edge` | `color-mix(in srgb, var(--note) 70%, #000)`; dark 75% (the folded corner) |
| `--note-ink-muted` | `color-mix(in srgb, var(--note-ink) 72%, var(--note))` (muted text on a note); 5.60 / 8.19 on `--note` |
| `--grain-opacity` | .05; dark .07 |
| `--lift` | The soft shadow of a cut-out box; dark a 1px line, #2E2E2E |
| `--highlighter-mix` | 72%; dark 38% (the part of the tape color in the stroke of the highlighter) |
| `--marker-rim` | 0px; dark 2px (the rim around the ink border of a page marker) |
| `--scribble-mix` | 0%; dark 100% (the part of the tape color in the scribble of a spent circle; the rest is the outline color) |

## Contrast test

The package has a unit test that computes the contrast of each text pair in
the table above, in both modes, and fails below 4.5 : 1 (3 : 1 for
`--rule-strong` and `--caution` as a mark). When you add a text token, add a
row to the test. The test also checks the two texts on the highlighter,
`--ink` and the muted text, on each of the 13 accent colors in both modes
(ORC-647). The colors of 5e words are in the CSS of the app, and a unit
test there checks them with the same math: `--flag-ink` on the body and on
the end of each page marker (ORC-648), and the ten damage types on
`--paper-raised` and `--panel` in both modes (ORC-649).

# Type and texture

* **Newsreader** at weight 450 for body text, headings and values. Use
  tabular lining digits for numbers. Body size 17px, line height 1.5.
* **Page title:** the `h1` of the first page, a list and an entry of the
  Compendium is Newsreader 28px,
  weight 560, line height 1.2. It is the largest text of the page, so the
  name of the page is clear after each jump (ORC-407). My Content,
  Import (ORC-430), the guide to moving from Dungeon Master's Vault
  (ORC-432), Characters (ORC-484), the homebrew forms (ORC-489),
  Preferences and the Not found page (ORC-490), the page of a pack and
  the Review interactivity page (ORC-491) have it too. The other pages keep their
  titles for now.
* **Entry heading:** the name of a feature or a trait in a Compendium
  entry is Newsreader 19px, semibold, line height 1.3. It is larger than
  the 17px body text, so each feature is easy to find in a long entry,
  and smaller than the 20px section title of its part (ORC-439). A
  heading inside an SRD text stays at the body size, semibold.
* **Inter** for labels: 10.5px, uppercase, 0.08em letter spacing,
  `--ink-muted`. Sheet ability labels (STR, DEX...) are 13px. 10.5px is
  the one small size: a label, a tag or a caption is never smaller
  (ORC-515).
* Self-host both fonts with `@fontsource-variable/newsreader` and
  `@fontsource-variable/inter`. `theme.css` loads them. Use Newsreader's
  files with the optical-size axis and set `font-optical-sizing: auto`, as
  the prototypes do. The app makes no
  third-party font request.
* **Grain:** an SVG noise layer over the page, fixed, with no pointer
  events, at `--grain-opacity`. The sheet prototype has the SVG.
* **Focus:** `:focus-visible` gets a 2px `--info` outline with a 2px offset.
  On a note or a flag tab, the outline is `--note-ink` or `--ink`.

# Light and dark

* Light is the paper page. Dark is OLED black and white: `--paper` is pure
  black, and the accents shift to suit the black page. The stuck notes, the
  alert notes and the flag tabs stay bright in dark mode, with black text.
* The app **follows the system theme** by default. A stored override in
  `localStorage` key `theme` (`"light"` or `"dark"`) sets
  `data-theme` on `<html>`. Match System removes the key. It does not store
  the word "system".
* `theme.css` has a two-branch `dark` custom variant: it matches
  `[data-theme=dark]`, and `prefers-color-scheme: dark` when the page is not
  `[data-theme=light]`. The dark values are written twice (media query and
  attribute), because plain CSS cannot share one block between them.
* Set `color-scheme` in each mode, so that scrollbars and native controls
  match.
* The package exports a classic inline **head script** that applies the
  stored override before first paint, and a `useThemePreference()` hook.
  The hook writes the key, sets or removes `data-theme`, and listens for the
  `storage` event so that other open tabs change at once.
* The UI package owns the `theme` key. The app never writes it directly.

# The shared UI package

The package is `@orc-alchemy/ui` at `packages/ui` (ORC-148). It is private
and source-only: it ships TypeScript and CSS, with no build step. React is a
peer dependency.

* **Exports:** `./theme.css`, `.` (the components), `./gallery` (the
  gallery page), `./testing` (the test helpers for Vitest) and
  `./testing/playwright` (the test helpers for Playwright).
* **The gallery** (ORC-417) is a page that shows each component of the
  package in its states, with sample data. Its sections are in
  `src/gallery/`, and the app shows the page at `/dev/ui`, in its own
  chunk. The route is in all builds, so the beta has it also. The tab row
  has no link to it; Preferences has one. A PR that adds a component, or a
  state of one, adds it to a section. A test of the package fails when a
  component has no section.
* **`theme.css`** holds the tokens, the `dark` variant, the fonts, the
  grain, the body defaults and `@source "./src";`. The `@source` line is
  in the package's file, so the app's Tailwind build finds the package's
  classes with no setup.
* **The app's CSS** is `@import "tailwindcss";` then
  `@import "@orc-alchemy/ui/theme.css";`.
* **Rule:** the package has no 5e words. It never imports the engine or
  app state. The 5e sheet parts (ability block, hit point row, skills, the 5e
  lists in `builders/fields.tsx`) stay in the app.
* **Base UI stays inside the package.** The app imports controls only from
  `@orc-alchemy/ui`, never from `@base-ui/react`. `@base-ui/react` moves from
  the app's dependencies to the package's.
* **Tailwind's default colors** are removed from the app with
  `--color-*: initial` in its CSS (ORC-170). Only the role tokens make
  color utilities.
* **Note:** ORC-148 assumes that Demiplane's web pages become a sibling
  workspace package that uses this package. If they go to another
  repository, publishing the package is Demiplane work.

# Controls

One component for each control, with simple props, for example
`<Select value options onValueChange />` (ORC-152). The prop names follow
Base UI, and a label around the control names it.

| Today | Becomes |
|---|---|
| 15 checkboxes, the `Checks` group | Checkbox (square marks) |
| The radio group in `ConflictResolution` | Radio |
| `ValueChecks` ("one number or none") | Checkbox, same look as the old app |
| 12 native selects, and the `Select` in `builders/fields.tsx` (37 call sites) | Select |
| "Add an item" (Equipment) | Combobox (type to filter) |
| "Add an extra cantrip at level" (ClassForm) | Menu |
| 6 number inputs | NumberField (its role is textbox, so 2 e2e queries change) |
| 7 `window.confirm` calls | AlertDialog through one shared `confirm()` hook |
| Buttons | Button |
| The three `aria-pressed` groups | Toggle and ToggleGroup |
| Fieldsets, `FieldProblems` | Fieldset, Field |
| The one `<datalist>` input | Autocomplete |

The homebrew forms (ORC-195) add these parts. The
[Homebrew forms spec](homebrew-forms.md) gives their look.

* **FieldLabel:** a label above its control, in Inter caps.
* **TextInput** and **TextArea:** boxed text fields. TextArea stays a native
  textarea. The placeholder text is `--ink-muted`, 6.84 : 1 light and
  9.36 : 1 dark (ORC-489). A text field with a problem (`aria-invalid` or
  `data-invalid`) has a 2px `--danger` border, 5.69 : 1 light and 6.90 : 1
  dark.
* **SelectBox:** a select that fills a box, with its label at the top.
* **XButton:** a square X button with no text. Its `aria-label` names it.
  With `icon` it draws the `x` pixel icon in place of the X of two lines,
  as on the toast (ORC-578).
* **Button `wide`** and **Fieldset `look="section"`:** a full-width button
  with the text on the left, and a section title in Inter caps, with a rule
  after it.
* **Button `plain`** (ORC-285): a button with the look of the text around
  it: its font and color, no box. A mouse over it underlines its text. Use
  it for a name in a list that opens more.
* **ReasonButton** (ORC-602): a disabled button can have a tooltip with
  its reason. The tooltip is an ink box with paper text, Inter 13px, at
  most 260px wide, under the button and on top of the page. It shows under
  a mouse, on keyboard focus and after a tap, and Escape hides it.
  Another control can have the same tooltip (`useTooltip`, ORC-659), for
  example the normal value of a number with [the form mark](#the-form-mark).
* **ListRow** (ORC-285): a row of a list as a button, the full width,
  flat, with a hairline under it, and an optional part at its end. It has
  the panel fill under a mouse or the focus. While it is current
  (`aria-current`) it has the ink fill and paper text, and its focus ring
  is paper, inside the row. The rows of the ListModal are ListRows. With
  `currentLook="tint"`, the current row has the panel fill and an ink bar
  at its left. Use it where the ink fill would read as a pick, as in the
  ListPanel and in the spell lists of the Spells panel and of the builder,
  which also make the name bold (ORC-488).
* **Fieldset `action`:** a small control at the end of the section rule,
  for example the "Remove" link of an added modifier (ORC-197). It is not a
  part of the section's name.
* **SectionHeadings** (ORC-489): a wrapper that makes the title of each
  section Fieldset in it a heading of the level that it gives. The look
  does not change. A fieldset in a section is a part of it, and its legend
  is not a heading.
* **Autocomplete `openOnClick`** (ORC-489): a click on the field opens the
  list. The list shows each suggestion while the text is empty or is one
  of the suggestions. Typed text filters the list.
* **Fieldset `look="block"`:** a group inside a section, with a rule on
  its left side and a bold title in the body font (ORC-200). An `action`
  stays on the title row.
* **Flash (`ui-flash`):** a part that the user just added flashes once in
  the note yellow (`--note`), 10px past its edges, with rounded corners.
* **Toast** (ORC-326): sticky notes at the top centre of the
  screen, 16px below the top edge and the safe area (ORC-578). They take
  no space in the page. A note has a flat color, `--note-ink` text (Inter
  18px, weight 500), a 24px folded corner at the bottom right and a soft
  shadow. It is not tilted. It is 640px wide, or the width of the screen
  less a 16px gutter on each side, and 80px high or more. A long text
  wraps.
  * The colors are the colors of the [alert note](#alert-note): blue
    (`--note-blue`) for the status text, red (`--note-red`) for an error
    (a refusal), and yellow (`--note`) for a note above the status. There
    are at most two yellow notes, one under the other. On the sheet, the
    note of a form that ended is under the concentration note (ORC-663).
    The colors stay light in dark mode.
  * Each text that the user can close has the same X, the `x` pixel icon
    at the middle of its right side. There is no "Dismiss" button. One
    action button can come before the X, for example "Undo". A note that
    only an action can solve has that action and no X, for example "Try
    again" when the Compendium does not load.
  * The status text hides after 6 seconds, but not while the focus is on
    the toast or the pointer is on one of its buttons. The note stays.
  * It is above a modal dialog and under a small popup or a menu. An
    error is above the small popups too (ORC-372).
  * Only the buttons take a tap: a tap on the text or on the note goes
    through to the page under it (ORC-486).

The picker controls (ORC-196) replace the groups of checkboxes on the
homebrew forms. They have no game words: the app gives the lists.

* **ListModal:** a modal with a title, a close X and one list that scrolls.
  Each row is a button with a name, an optional short example and an "Add"
  mark. The app can set another mark, for example "Choose". Esc or a click
  outside closes it. At 600px and less it fills the screen. By default a
  pick closes it. With `stayOpen`, it stays open, and its footer shows the
  number of picks and Done. The app can set the footer text, for example
  "3 on the form". Either mode can have a search field (ORC-138). With
  `stayOpen`, a pick of the only row that matches the search text clears
  the text and puts the focus in the search field (ORC-489). Rows
  with a group show under a small heading; the modifier list gives no
  groups. The owner sets `open`, so a caller can open and close it itself,
  for example for one slot of a table. Its backdrop is a 40% ink wash, as
  in the prototypes. A row that cannot be picked is locked (ORC-343): it
  has the lock icon and a dimmed `--ink-muted` name, and the reason in
  12.5px muted Inter at its right, in the place of the mark. It keeps
  the focus and the arrow keys, and a click picks nothing.
* **Scroll cue** (ORC-512): a list that has more content past an edge
  fades at that edge: a 35% ink shade is darkest at the edge and fades out
  over about 12px. At the end of the scroll the edge has no shade. The shade is under
  the rows, so a row keeps the contrast of its text, also when the edge is
  at the edge of a row. It is static, with no motion. The first use is the
  list of the ListModal. A list that scrolls from left to right can use it
  too (`useScrollFade`).
* **ListPanel:** a list with a detail panel (ORC-347), for the main pick
  of the Background and Race steps. The list is 250px wide at the left,
  the panel is at the right, and the two have one fixed height of 440px.
  A row has a 16px place for the check of the picked row or the lock,
  the name in 14px Inter, and a short aside in 11px muted Inter under
  the name, for example the pack. The name has the full width of the
  row, and a long aside wraps (ORC-429). The current row has the tint look
  of a ListRow: the panel fill and an ink bar. The ink fill would read as
  a pick, which has the check and a bold name (ORC-488). The panel content scrolls, and its action row stays at
  the bottom on a `--rule-strong` line. Both parts are `--paper-raised`
  with a `--rule-strong` border. A part narrower than 560px has the list
  at the full width, 400px high, and the detail opens in a Dialog.
* **Dialog:** a modal for a form or other content, added for Customize
  (ORC-134). It has a title, a body that scrolls, and a footer. The footer
  shows Cancel, then the owner's actions, for example a solid Save. It is
  up to 720px wide. At 600px and less it fills the screen. Its backdrop is
  the ListModal's 40% ink wash. When it opens, the focus goes to the first
  control of the body. If the body shows its controls later, the first
  control gets the focus when it shows. Cancel, Esc and a click outside
  ask the owner to close it, so the owner can ask first. A ListModal, an
  AlertDialog or another Dialog that the body opens shows above it. Esc
  and a click outside then close only the top one, and the focus comes
  back into the Dialog. With `size="narrow"` it is up to 520px wide, for
  a short form or list such as the rest dialogs (ORC-319). With
  `size="wide"` it is up to 1100px wide, for
  the Spells panel (ORC-270). The owner can then give its own header in
  place of the title row; the title still names the dialog for a screen
  reader. The footer is optional. A wide Dialog with no footer closes
  with an X in its header. Under 720px the X of each Dialog is 44px
  (ORC-284, ORC-570). A Dialog of
  another size can have no footer too, for content to read, such as the
  About modal of the builder (ORC-347). Such a Dialog can still have a
  footer row with only the owner's actions and no Cancel, for example
  "Choose Fighter" in the class modal. The row does not scroll with the
  body (ORC-367). When it opens, the focus goes to the first control of
  the body if there is one, else to the first action of that row, else
  to the X. The owner can also set the control that gets the
  focus when it opens. With `fill`, a wide Dialog is the height of the
  window less its 16px margins, and its body has no padding and no
  scroll: the owner lays it out, for example as two panes that scroll
  apart (ORC-285). A Dialog of the normal size can have a step rail, in a
  row between the title and the body. The row does not scroll with the
  body. It can also have a fixed height, 640px or the height of the window
  less its 16px margins, so that it keeps one size when its body changes.
  The Level up popup has both (ORC-600).
* **AlertDialog** (ORC-163): a question with a Cancel button and an action
  button, which `confirm()` shows. Cancel has the focus when it opens. It
  can have a body below the question (ORC-344), for example the list of
  the picks that a change removes. The body describes the dialog, and it
  scrolls when it is long, so the buttons stay in view. When it closes,
  the focus goes back to where it was when it opened. The owner can give
  `finalFocus`, the control that gets the focus at the close, when that
  place is gone, for example a list that closed when its pick opened the
  question. The action button has the check icon. The owner can give
  `actionIcon`, for example the trash icon for a delete (ORC-489). The
  action is the solid button. With `strong: "cancel"`, the cancel button
  is the solid one: use it when the action drops work, as Leave does on a
  page with changes (ORC-489). Its backdrop is the ListModal's 40% ink
  wash, as each modal has (ORC-512).
* **SidePanel** (ORC-341): a modal panel at the right side of the
  window, over the page. It is the full height of the window and up to
  440px wide. Under 720px it is the full width. It has a title row with a
  Close button, and a body that scrolls. It has the `--paper` fill, a
  1.5px ink border on its left and the `--note-shadow` offset shadow. Its
  backdrop is the ListModal's 40% ink wash. When it opens, the focus goes
  to Close. Close, Esc and a click outside close it, and the focus goes
  back to the control that opened it. It does not move when it opens or
  closes, as the other dialogs. The full sheet panel of the builder uses
  it.
* **Token** and **Tokens:** a pick as a small box with its name and an X
  named "Remove {name}". Tokens sit on one line that wraps, and a long name
  wraps inside its token. A token can hold a small control. A token can
  have a short muted note after its name, and a dashed border (a token that
  the app adds by itself).
  Its name can be a button that opens a small popup under it. The popup can also open
  when a mouse is over the token, with no focus move, and it closes when
  the mouse leaves, unless a click opened it. Slot circles in a token are
  15px, with a 24px tap area (ORC-323).
* **Page marker** (ORC-648): the look of a token in Conditions and statuses,
  as a flag tab of the shell. It is 30px high, with a body of 55% of its
  color on white and an end in the full color. The end is 30px wide and
  holds the X, or it is 12px wide with no X. The label is Inter caps,
  12px, weight 600, in `--flag-ink`. A condition that takes the character
  out of the fight has a 2px ink border (ORC-486), and in dark mode a
  rim of 2px in the color of the marker around it (`--marker-rim`),
  because the ink of a marker is black there too. The colors are the same
  in both modes. They are `--condition-…` tokens in the CSS of the app
  (`sheet-colors.css`), and
  [Conditions as page markers](notebook.md#conditions-as-page-markers)
  lists them. The X stays in `--flag-ink`, and a hover darkens the end
  behind it. Under 720px the name and the X have a tap area 40px high,
  and a marker with a note is set tighter, so Unconscious at 0 hit points
  and "+ Add condition" stay on one row at 390px. The end can hold a button
  with a text in the place of the X, as "Turn back" of the form of the
  character has (ORC-659): 12.5px in `--flag-ink`, not in caps, and
  underlined. The end is then as wide as the text, with 10px at each side.
* **Source tag** (ORC-345): a small box that only shows where a value
  comes from, for example "+2 Race" in an ability box of the builder. It
  is not a Token and not a ui control: it has no X and no action. It has
  11.5px Inter text in `--ink`, the `--paper-raised` fill and a 1px
  `--rule-strong` border. The border is the lighter rule on purpose, as
  in the prototype, so that it does not look like a pick with the Ink
  border of a Token.
* **Token for a slot** (ORC-138): the name is a button with a small muted
  "Change" after it, and opens a list for a new value. A marked token has
  a 1.5px border, a 4px `--note` bar on its left and semibold text. Its X
  can have another name, for example "Put back {first value}". When the X
  goes and the token stays, the focus goes to the token's name button.
* **AddButton:** a `wide` button, "+ Add a skill" on the left and the number
  of options that remain ("15 options", or "1 option") on the right
  (ORC-572). With `detail`, the button shows that text after the label in place of the count: small and
  muted, cut with "…", and on a second line that wraps in a button that is
  narrower than 520px.
* **Picker:** Tokens, in the order of the options, then an AddButton that
  opens a ListModal with `stayOpen`. A locked option is a locked row and
  is not in the count. The app can reserve a number of token lines (28px
  each, 6px apart): the token line then keeps that height before the
  first pick, so a pick does not move the add button (ORC-343).
* **SegmentedToggle:** a segmented toggle for a short list of words, for
  example None / Fixed / Scaled, on ToggleGroup. The options are a prop.
  With `fill`, the segments are the equal cells of a grid, with 1px ink
  lines between them, for example the four methods of the ability scores
  in two rows on a narrow page (ORC-345).
* **NumberToggle:** a SegmentedToggle of numbers, for example
  None / 1 / 2 / 3. The numbers are a prop.
* **Chips:** number chips with an X, and a "+ Add" Menu. `AddChip` is the same dashed "+" button alone, for an empty slot.
* **Menu:** an item can have a short note in small muted type at the end
  of its line, for example "immune" (ORC-322). An optional title in bold
  goes over the items and names the list. A menu that picks one of its
  items has radio items, and the checked item is bold. A menu that picks
  some of its items, for example a filter, has checkbox items with the
  square mark, and it stays open after a pick (ORC-393). The checked
  radio item also has a check mark before its name, in a 16px column
  that each radio item keeps (ORC-486). An item can be disabled: it is
  muted and takes no pick. The trigger is a
  ghost button, or a bare button that has no look of its own, for
  example the Armor Class box of the sheet (ORC-325). The owner can give
  the menu the width of another part, for example the vitals panel on a
  phone; the menu is then at least that wide and as tall as the screen
  lets it be. Narrower than 720px, each item is 40px tall.
* **PictureSelect** (ORC-651): a select whose options are pictures. It is
  a button 40px high with the look of a Select, and it shows the picture
  and the name of the pick. It opens a small popup. The option for the
  default is on a row of its own there, with its name beside its picture.
  The other options are in an even grid under it, in groups that can have
  a heading. An option is 40px high or more, has the panel fill under a
  mouse, and a 2px ink ring inside it while it is picked. The name of an
  option shows in the tooltip of the ReasonButton, above the option, under
  a mouse and on keyboard focus. The arrow keys move the focus and pick
  nothing. A list higher than 420px scrolls in the popup.
* **SplitButton** (ORC-320): a Button and an arrow part that touch, in a
  group. The main part does the usual action and can show a pixel icon.
  The arrow part has a down mark, a 1px line of the paper color on its
  left, and opens a menu. The menu has a bold title, then items in up to
  three columns that line up: the label, a bold value, and a muted note at
  the end. A disabled item is muted. An optional note in small muted text
  is at the bottom. The menu has the `--paper-raised` fill, a 1px ink
  border and the note shadow, as a popup. It opens under the control, at
  its end; the owner can give it the width of another part, for example
  the full width of the panel on a phone. The two parts disable apart.
  With no items it is a plain Button. The Cast control of the Spells panel
  uses it.

**Test helpers** for these: `pickFromPicker` and `removeToken`, for Vitest
and for Playwright.

**FileField** (ORC-430) takes one file. It is a box on `--paper-raised`
with a 1.5px dashed `--rule-strong` line. In the box are a ghost button
with the `import` icon, "or drop the file here" in muted Inter 13px, and
an optional hint in muted text under them, which describes the input.
The button opens the file dialog. It is a label around a native file
input that only a screen reader sees, so the input has the focus, the
keys and the name, and a test finds the input by its label. When a file is over the box, the
line is solid `--info` and the fill is `--bubble`. While the owner reads
the file, the button has the busy look and the box says "Reading
{file name}…". On a touch screen the drop line does not show. A dropped
file is not checked against `accept`: the owner checks the content.

Every Select, Combobox and NumberField in the app is boxed, not only in the
homebrew forms: a 1px ink border on `--paper-raised`.

These stay native and get the theme through Tailwind: the two `<details>`
disclosures (style them with the `open:` variant) and links. The builder
step bar becomes the step rail of the
[Character builder spec](character-builder.md#the-step-rail). It stays a
`<nav>` with `aria-current`.

The step rail adds two parts to the package (ORC-340). They have no game
words.

* **StepRail:** one row of step buttons on a rule, in a `<nav>` with a
  list. Each button shows the number of the step in small muted type,
  then its name, in Inter 13.5px. The current step has ink text and a
  3px ink underline on the rule. The weight does not change, so the row
  does not move. A step with picks left shows the number as an inline
  note after its name. A step with picks to remove shows a red inline
  note, "Remove 1". The name of the button has the marks in words:
  "Class, choose 2". A step with nothing to pick is faded, and it
  still opens. Its text is the muted color mixed 86 percent with the
  paper, at a regular weight, so it keeps 4.5 : 1. Each step keeps the
  place of its mark, also with no mark, so a new mark moves no other
  step (ORC-488). The row does not wrap. When it is wider than its column,
  it scrolls sideways, and the current step scrolls into view.
* **LeftMark:** the mark at the right of a selection heading: "Choose 2" as
  a yellow inline note, "Remove 1" as a red inline note, or the `check`
  icon and "Done" in muted Inter. The three marks are in one box with a
  fixed height and a minimum width, so the heading keeps its place and
  its size. The mark is a part of the heading text for a screen
  reader.

The [Compendium spec](compendium.md) adds one part (ORC-390). It has no
game words. The lists, the spells table and the level table use it.

* **Table:** a real `<table>`. The column headings are Inter 12.5px bold, at the
  bottom of the heading rows. A body row is 15px Newsreader, with a
  `--rule` hairline above it and 4px padding. The first cell of each row
  is the row heading, in the body weight. A number column is at the
  right, in tabular digits.
  * **A heading that sorts** is a plain button, with `aria-sort` on its
    column. The sort mark is the `up` icon (ascending) or the `down`
    icon (descending), after the text, or before it in a number column. Each
    icon is a small triangle, 10px wide and 7px high (ORC-404). The mark
    has a 16px place in each heading that sorts, so a heading does not
    move when the mark comes or goes. The table does not sort the rows:
    the app sorts them.
  * **A group heading** is centred above its columns, with a
    `--rule-strong` hairline under it. The heading of a column with no
    group is over the two heading rows.
  * **A narrow column** does not show while the box of the table is
    narrower than 560px (a container query). At 390 only the other
    columns show.
  * **The scroll box:** the table scrolls sideways in its box, and the
    page does not. The cells do not wrap while the box is narrower than
    560px, and a long text cell wraps in a wider box (ORC-397). The first
    column stays in place, on the `--paper` fill, with a `--rule`
    hairline at its right.
    The box takes the focus, so the arrow keys scroll it, and it is a
    region with the name of the table.
  * **A heading row that stays** (`stickyHead`), for a long table that
    does not scroll in its box: the heading row stays at the top of the
    page, on the `--paper` fill, with a `--rule-strong` hairline under it
    (ORC-407).
  * **A column on one line** (`nowrap`), for a short value such as
    "1 bonus action": its heading and its cells do not wrap (ORC-407).
  * **A column that fits its content** (`fit`), for a short value or a
    control at the end of a row: a number, a box, Edit, Delete. The
    column has the least width, on one line, and the other columns share
    the rest of the table. Two such columns are 24px apart, and 12px
    apart while the box of the table is narrower than 560px. Thus the
    controls of a row end where the table ends, and they keep their
    places when the rows change (ORC-491).
  * **A column with a width** (`width`), for a column whose longest text
    is known: the column keeps its width when the rows change (ORC-491).

**Test helpers** at `@orc-alchemy/ui/testing`: "pick an option" for Vitest,
"pick an option" for Playwright, and "answer the confirm dialog". The
`.checked` reads become `toBeChecked()`.

**Icons.** The app uses text labels. A drawn icon is only an addition to a
text: it is an SVG in the package, in the text color (`currentColor`), with
`aria-hidden`, so the text names the control or the label. It is not an
emoji. The first icon is the lock, `LockIcon`, for a value that
cannot change, for example an always-prepared spell in the
[Spells panel](spells-panel.md#the-prepare-control) (ORC-287).

**Pixel icons** (ORC-272). A button or a link can show one pixel icon
before its text. The art is from Ethan's sprite sheet: a grid of 16 by 16
pixels, a shape of 2-pixel blocks, an edge of 1 pixel above the shape, and
a shadow of 1 pixel below it. `PixelIcon` in the package draws an icon at
16px, so each pixel of the art is one CSS pixel. The shape has the text
color, the edge has 75 percent of it, and the shadow has 25 percent of it.
Thus one drawing is correct on paper, in dark mode, and in a solid button.
The rows of each icon are in `packages/ui/src/Icon.tsx`, and those of the
sticker icons are in the `icons-*.ts` files beside it. `Button` and
`ButtonLink` take the name of an icon in `icon`.

| Icon | Use |
| --- | --- |
| `pencil` | A control that opens the builder, a Customize dialog, or a homebrew form: a place where content changes. |
| `check` | A control that confirms and closes: Save or Done of a dialog, of a homebrew form or of the builder, and the action of a confirm dialog. Also the "Done" left mark of a builder selection (ORC-340). In a list with a detail panel, the mark of the picked row, the mark before "The {noun} of this character" in the panel of the picked option, and the button "Choose {name}" of the panel, which picks and closes the list (ORC-347). |
| `x` | A control that closes and does not keep the changes: Cancel. |
| `sparkles` | A control for spellcasting: All spells, Prepare spells, the Cast button of a spell (ORC-320), and the Spend a slot button of a slot cost (ORC-470). |
| `external` | A link that opens a page of another site: Send feedback. |
| `download` | A control that writes a file to the device: each Export button. |
| `moon` | Only the Rest button of the character sheet (ORC-318). |
| `left` | A control that goes back: Back to List and each "Back to" link. |
| `plus` | A control that makes a new record or adds to a list: New character, the "New content" menu of My Content, each "Add" button, and a button that increases a number. |
| `minus` | A button that decreases a number. |
| `trash` | A control that deletes a record or removes an item from a list: Delete and Remove. |
| `import` | A control that reads a file or pasted text into the app: the Import links and buttons. |
| `dice` | A control that makes a random result: Random character and Re-roll, and the roll buttons and "Roll all" of the hit points of a class block in the builder (ORC-351). |
| `save` | The Save button of the action row, which writes the character and closes nothing. |
| `lock` | A value that cannot change. `LockIcon` draws it with no space after it. |
| `paw` | Only the Transform button of the popup that picks a form ([Wild Shape spec](wild-shape.md#the-button-transform), ORC-657). |
| `up`, `down` | The sort mark of a table heading that sorts: `up` for the ascending order, `down` for the descending order (ORC-390). Each is a small triangle and not an arrow (ORC-404). `up` is also the icon of the Level up button on the sheet (ORC-600). |

A confirm dialog shows the check and the x only when its cancel text is
"Cancel". With another text, for example "Stay", the action can be the one
that drops the changes, so the two buttons have no icon.

A button that shows only an icon, for example the plus and the minus
beside a level, has an `aria-label`.

Do not use an icon for a second meaning. A control without a row in this
table has no icon.

**Class icons** (ORC-337). Each SRD class has one pixel icon. A class icon
goes only with the name of its class. In the Class step of the builder,
it is in a class card, in the modal of a class and in the header of a
class block. See the [Character builder spec](character-builder.md#the-class-step).
In the Compendium, it is in a card of the classes list and before the
name of the entry of a class. See the [Compendium spec](compendium.md).
The package has no 5e words, so the name of an icon is the name of its
drawing, and the app holds the list of the icon of each class. A sticker is
the exception to the rule: a rogue can have the leaf of the druid as its
sticker.

| Class | Icon | Drawing |
| --- | --- | --- |
| Barbarian | `anger` | An anger mark. |
| Bard | `note` | A music note. |
| Cleric | `sun` | A sun with its beams. |
| Druid | `leaf` | A leaf. |
| Fighter | `helmet` | A helmet. |
| Monk | `figure` | A seated figure. |
| Paladin | `shield` | A shield. |
| Ranger | `arrow` | An arrow. |
| Rogue | `dagger` | A dagger. |
| Sorcerer | `spiral` | A spiral. |
| Warlock | `chain` | A chain link. |
| Wizard | `book` | An open book. |

**Stickers** (ORC-645). A `Sticker` is a pixel icon that is cut out around
its shape: a dark outline, then a white edge, then a soft shadow. The shape
has the sticker color of an accent color, with a lighter edge above it and
a darker shadow below it. A sticker is 24px, 48px or 72px, so its pixels
stay sharp. It is decoration, with `aria-hidden`. 67 pixel icons are
there for the stickers, and of these only `paw` is also in a control (the
table above). Their names are in
[Notebook look § The icons](notebook.md#the-icons), and the look is in
[Notebook look § Stickers](notebook.md#stickers).

**Split button and popup.** The
[Sheet interactivity spec](sheet-interactivity.md) adds two parts. A split
button is a Button with an arrow part that opens a Menu (the Cast control,
built as SplitButton in ORC-320).
A popup is a small panel under the box that opens it, with a title and its
controls (hit points, hit dice, a pool).

**A box out of the Tab order.** A Checkbox can take `tabIndex={-1}` when a
key on another control changes it, for example Space on a row of a list
that is one Tab stop. A mouse and a screen reader still reach it.

## Button weight

A button is a ghost button unless a rule of this section makes it solid
(ORC-515). The rules come from four answers of the owner to the same
question, on the sheet (ORC-485), the play controls (ORC-486), the
builder (ORC-488) and the homebrew forms (ORC-489). A critique or a
round applies them and does not ask the question again.

* A **view** is a page, a dialog or a popup. A part with its own action
  row is also a view, for example the detail panel of a list or the
  Organize mode of a box.
* A view has one solid button at most.
* The solid button is the action that completes what the view is for:
  New character on Home, Next in a step of the builder, Save in a form,
  "Choose {name}" in a detail panel, Cast in the spell view, Finish in a
  rest dialog, Damage in the Hit points popup.
* A mode or a dialog that saves each change at once has Done as its
  solid button, because Done completes it: the Organize mode and the
  Edit tabs dialog of Features & traits.
* A page that the user reads or plays from has no solid button: the
  character sheet, a list, an entry of the Compendium. A part of such a
  page can be a view with a solid button of its own.
* A button that only goes to a different page is a ghost button: Back,
  Edit, and Done of the builder. Cancel is a ghost button. Close, or
  the X, of a view that the user only reads is a ghost button.
* When two or more actions of a view are equal, each of them is a ghost
  button. The action row of the sheet is the example: Rest, Level up,
  Edit and Export.
* A button that deletes something or drops the work of the user is
  never solid. In a question that deletes or drops something, the safe
  button is the solid one and has the focus: Cancel, or Stay in the
  leave question of a form. The action is a ghost button: Delete, Reset,
  Replace, Remove, Leave. The owner decided this on 2026-12-15.
  ORC-489 builds it for the leave question of a form, and ORC-516
  builds it for the other questions of the app.
* The `link`, `plain` and `bare` variants are for a control in a line
  of text or in a row of a table. These rules do not apply to them.

A section of this document that names a solid button follows these
rules. A solid button that does not follow them needs a decision of the
owner.

## The form mark

A number that the form of a creature changes has a green mark at its top
right (ORC-659). The [Wild Shape spec](wild-shape.md#the-mark) says which
numbers have it and what its popup says. The mark is the smaller spark of
the `sparkles` icon: four blocks around an empty center, in `--success`,
with no edge and no shadow. It has two sizes:

| Size | Block | Where |
| --- | --- | --- |
| 9px | 3px | Armor Class, Initiative, Speed and the modifier of an ability box. |
| 6px | 2px | A save, a skill, the score of an ability box, Proficiency Bonus, Passive Perception and Hit dice. |

Its top is one block above the top of the digits, and it starts 1px after
the number. It is out of the flow, so no number moves when it comes or
goes. On the stroke of the highlighter it has the color of the text there.

# Paper patterns

These patterns are in the package. They have no game meaning.

* **Framed box:** a value in a box with its label under it, in Inter caps.
  A small control can be at the end of the label row, on its rule, for
  example a button that opens more (ORC-285).
* **Small box:** a small value and label box.
* **Stat box:** a box with a large value and a hanging oval for a second
  value. The app's ability block uses it.
* **Shaded panel:** a `--panel` area that groups related boxes.
* **Cut-out box** (ORC-644): the look of each box on the character sheet
  and on the read-only sheet of the builder. The border is 42%
  `--rule-strong` on `--paper`, and the box has the `--lift` shadow. A
  framed box, a small box, the details box and the Gold box have 2px
  corners, and the shaded panel has 3px corners. The other boxes keep their
  shape. A box that is a button keeps its ink ring. The rules are in the
  [Notebook look spec](notebook.md#cut-out-boxes).
* **Washi tape** (ORC-646): a strip of pixel art, 96px wide and 20px high,
  turned by up to 2 degrees over the top edge of a box, with torn ends. It
  has one of 13 patterns and one of the accent colors. A framed box with a
  strip has 15px of space above its content, so the strip covers no word.
  It takes no clicks, and a screen reader does not see it. The boxes that have
  one are in [Notebook look § The tape](notebook.md#the-tape). A row of the
  Characters page has the tape down its left edge, 20px wide, with straight
  ends (ORC-652).
* **Square marks:** filled squares for "has it" (proficiency), drawn by the
  Checkbox. A box that stands for a group that is partly checked has
  the mixed mark, a bar of the same width, 2px high.[^orc-427]
* **Section rule:** a section title on a rule.
* **Slot circles:** a row of plain circles. A marked circle fills solid,
  in a color that is a prop (death-save successes `--success`, failures
  `--caution`). With the scribble mark (ORC-647), a marked circle stays
  empty, with an `--ink-muted` outline and a pencil scribble over it.
  Spent spell slots and spent uses have it. The rules, with the color of
  the scribble, are in
  [Notebook look § Crossed-out slots](notebook.md#crossed-out-slots).
  With a change handler, the user can change the group (ORC-270). A click
  on an empty circle marks the first empty circle from the left, and a
  click on a marked circle clears the last marked one. Thus the marked
  circles are always together on the left. A circle that can change
  has a 17px drawing and a tap area of 28px or more. A circle that cannot
  change has a 15px drawing. The group is one Tab stop,
  and the arrow keys change it by one. Home and End do nothing: they
  would spend or give back all the slots at once, a bulk change with no
  question first (ORC-487). With the diamond form, each circle is a
  diamond, for Pact Magic slots. A group can be a column, with the first
  circle at the top, for the columns of the Spell slots block. A copy of
  a group takes clicks only: it is not a Tab stop, and a screen reader
  does not see it (the level headings of the Spells panel). The
  [Spells panel spec](spells-panel.md#spent-spell-slots) has the full
  rules.
* **Highlighter** (ORC-647): a stroke with soft ends in the tape color of
  the accent color, behind a text on `--paper-raised`. It takes no space.
  The rules are in
  [Notebook look § The highlighter](notebook.md#the-highlighter).
* **No layout shift:** a change to the play state does not move the other
  parts of the sheet or change the size of a dialog. A box keeps the space
  for a mark, a caption or a tag before it shows. See
  [No layout shift](sheet-interactivity.md#no-layout-shift).
* **Current / max:** current at full size, then `/ max` at the same size in
  `--ink-muted`, with no label. Use it for every current / max pair: hit
  points and feature pools.
* **Stuck note** and **use bubble**: see [Notes and bubbles](#notes-and-bubbles).

# Notes and bubbles

## Stuck note

A tilted yellow note above a box (ORC-146). `--note` fill, `--note-ink`
text, about 2° tilt, a folded bottom-right corner, a soft shadow. It stays
the same yellow in dark mode.

* **Placement rule (hard):** the note takes its own space above the box it
  marks. It overlaps only the box's top border. It must never cover the
  box's content.
* **Where it goes:** only where the user must act. Unresolved content on
  the sheet, and key conflicts before import.
* **Inline note:** a small form of the note, in the line of text. The line
  grows to fit it, so it covers nothing. The builder step rail shows its
  count of picks left as an inline note. A selection with picks left
  has "Choose n" as an inline note at the right of its heading. A
  selection with no pick left has the `check` icon and "Done" there. See
  [Marks, not sentences](character-builder.md#marks-not-sentences). Too many picks
  is a red (`--note-red`) inline note, on the step rail and in the
  heading (Ethan, on PR #65).
* Information that needs no action, such as an import-log warning, stays as
  `--warning` text.

## Alert note

A flat note at the full width of the page block, above the page content
(ORC-147). It is not rotated. It has a folded bottom-right corner and a
small shadow. Inter 13.5px, weight 500. The color gives the meaning:

| Color | Meaning | Examples |
|---|---|---|
| `--note` (yellow) | You must act | "Not saving" (Export them now), "Updated in another tab" (Reload this page) |
| `--note-red` | Something failed | "Save failed" (Try again) |
| `--note-blue` | Information | An import summary |

A badge in capitals at the start names the tone: "Action needed" (yellow),
"Failed" (red) or "Note" (blue) (ORC-573).

Only blue alert notes have a dismiss button.

## Note line

A flat yellow line in the flow of a form, for something that the user can
act on there (ORC-206). `--note` fill, `--note-ink` text, Inter 13.5px. It
is not tilted, and it has no corner and no shadow. A link button at its
end is its action. The homebrew forms show suggested interactivity on it.

## Use bubble

The outline around a limited-use feature (ORC-146).

* `--info` outline, `--bubble` fill, a large radius.
* One clickable circle for each use, after the feature name. A spent circle
  gets a scribble (see Paper patterns).
* The rest type ("Long rest", "Short rest") in small caps in the top right.
  A 2024 feature can have two rules, or a rest that gives back fewer than
  all uses. The tag then names each rest, with the number of uses in
  after a colon when it is not all: "Short rest: +1, Long rest" (ORC-238, ORC-573).
* A pool (for example Lay on Hands) shows its number large under the rest
  type, as current / max.
* More than 8 uses show as a pool. A feature with 0 uses or fewer has no
  bubble. It is a plain feature.
* **The count in a line of the Equipment box** (ORC-561). The line has
  the count with no outline (`UseCount`). It shows at most 4 circles; the
  [Inventory spec](inventory.md#a-line-of-the-box) gives the reason. More
  uses show the uses left in a pill: `--info` outline, `--bubble` fill,
  Inter 13px, with no minus and no plus. With no use left, the pill is
  dashed `--ink-muted`.
* **The Use button** of a consumable item is a small ghost button in the
  place of the count. At a quantity of 0, it is disabled and keeps its
  place.
* When all uses are spent, the outline becomes dashed `--ink-muted` and the
  text greys. There is no cross-out.
* When the bubble is 380px wide or less, no column is kept free for the
  rest type (ORC-176). The name and the text use the full width, and the
  circles and the rest type share the line under the name. An action, for
  example a cost button, is on that line too, beside the rest type.
* Under 720px, the unit and the rest type of a pool in such a bubble are
  in two lines beside the number, thus the rest type does not wrap
  (ORC-570). A pool with an action keeps the one line.
* When the bubble of a pool is 240px wide or less, at each window width,
  the parts go below each other (ORC-570). The pool is under the name.
  The unit, the rest type and the action are below it, and go on more
  lines when they do not fit on one. The text is last. A bubble with
  circles keeps its one line.
* **Recorded.** The app records spent uses. A click on a circle is a sheet
  change. A pool has a minus button and a plus button beside its number,
  and a click on the number opens a popup. A feature with the unit `turn`
  has no circles, and the unit `day` shows as "Dawn". The
  [Sheet interactivity spec](sheet-interactivity.md#feature-uses) has the
  rules.
* **Resource parts** (ORC-469). The look is form A of the resource
  prototype. The
  [Features and traits spec](features-and-traits.md#the-resource-control)
  has the rules.
  * A mark after the name, in small caps, for example the action type.
  * The die: a small square mark after the circles, `--paper-raised` fill
    and a 1px ink border: "d10".
  * The unit: small caps under the number of a pool, "POINTS". Circles
    show no unit.
  * The facts: one line under the text. Each value has a small caps label
    before it: "MAX CR 1/2".
  * "Unlimited" shows in place of the count, at 19px. An Unlimited bubble
    is never spent.
  * The rest rules of a 2014 resource are in the tag, as for a 2024
    feature: "Short rest: +4, Long rest". The number after the colon is
    what the rest gives back, when it is not all. A rule that starts at
    a higher level than the class level does not show.
  * An action, for example a cost button, shows under the rest type.
* **Resource group.** The options of a resource are below its bubble, on a
  1.5px `--info` line at the left. An option reads as a normal entry: its
  name in bold, its mark, its text, and its cost button at the right. Thus
  the cost buttons of a group are in one column. When the resource is
  spent, the line is dashed `--ink-muted` also. The text of the options
  stays in ink. An option with free uses keeps its own bubble, with its
  cost button under its rest type. When the group is 380px wide or less,
  the cost button of an open option goes on the line below its text, at
  the right (ORC-481). The group is a CSS container, so this also
  applies in a narrow desktop column. Under 720px, an open option with no
  text keeps its cost button beside its name (ORC-570).
* **Closed bubble** (ORC-473). With a chevron before the name, a bubble
  can close. A closed bubble keeps its name, its mark, its count, its die,
  its rest type and its action, and hides its text, its facts and its
  unit. A closed resource also hides its rest type.
* **Cost button.** A ghost button, 12.5px, with the cost and the unit: "1
  point", "3 points". When less than the cost is left, it is disabled and
  keeps its place. A cost with one more rule than its count, as the button
  of an item that gives a form, shows the reason in the tooltip of the
  Reason button (ORC-666). A cost that the player chooses has the button "Spend ki points…", with the unit of the pool (ORC-573).
  It opens a small popup with a number field (1 at first, from 1 to the
  count that is left) and Spend. The popup is on top of the page and does
  not move the layout.

# App shell

Shell C, "Binder" (ORC-147). The package has a generic `Shell` with slots
for the logo, the navigation and the content. The app fills the slots.

* **Rail:** a 200px left margin rail holds the logo and the nav. A double
  `--margin-rule` line (1.5px, then a 1px line at 45%) separates it from the
  page. No punch holes.
* **Dots** (ORC-644): the page column has dots of `--dots`, 1.1px in
  radius on a grid of 20px. The rail has none. On the page, a ghost button
  has the fill `--paper`, so no dot shows behind its text. The user can
  turn the dots off in [Preferences](#preferences-page).
* **Flag tabs:** each tab is stuck to the margin rule. It has a pale body
  (55% of its color on white) and a solid end at the rule. The current page
  tab sticks out further, is solid all over and has a small shadow. Hover
  moves a tab out a little. The shape is a flat flag. Labels are Inter caps,
  13.5px, weight 600, in `--flag-ink`.
* **Flag tabs on a narrow page (680px and below):** the tabs stand in one
  row on the rule. A label is 12px at 375px and wider, and it gets smaller
  with the page to 11.5px at 360px and 11px at 344px. A label does not
  wrap. Two tabs have a short label there: "Content" for My Content and
  "Prefs" for Preferences. The name of the link is the label that shows
  (WCAG 2.5.3, Label in Name). The row goes 8px into the page margin on
  each side, so the five tabs fit from 360px. On a page narrower than
  that, the row scrolls sideways and the page does not (ORC-413).
* **Tabs, in order:** Characters `--flag-yellow`, Compendium
  `--flag-purple`, Import `--flag-blue`, My Content `--flag-green`,
  Preferences `--flag-orange` (ORC-391). The Compendium tab is current on
  `/compendium` and on each address below it.
* **Home** has no tab. The rail logo links to `/`. On Home no tab is current.
* **A place under the tabs** (ORC-650): a page can put a part in the rail,
  under the page tabs, with `ShellMargin`. At 680px and below, where the
  rail is the top strip, that part does not show. The character sheet puts
  [the photo](notebook.md#the-photo) there. `Photo` of `@orc-alchemy/ui`
  is an instant photo, white with dark ink in both modes. It shows only
  after its image loads. Its small size, 66px with no name, is for the rows
  of the [Characters page](#characters-page) (ORC-652).
* **Storage alerts** become alert notes at the top of the page block. Each
  one has a link button as its action (ORC-172):
  * "Not saving" has "Export them now", which starts Export all characters and homebrew. A
    message of the export shows at the end of the note.
  * "Updated in another tab" has "Reload this page".
  * "Save failed" has "Try again", which saves the pending changes of the
    open character again. A save that works removes the note.
* **Skip button** (ORC-489): the first Tab stop of each page is the button
  "Skip to the page". It shows only while it has the focus, at the top-left
  corner of the window. It puts the focus on the page block, past the logo
  and the tabs. It is a button and not a link, so the address does not
  change.
* **Feedback link (beta only):** a build with a feedback form shows "Send
  feedback" after the logo (ORC-293). It is an Inter link, 12px, weight 600,
  in `--ink-muted` with an underline. It opens the form in a new tab. In the
  rail it sits under the logo. In the top strip it sits at the right end of
  the logo row. A build without a form has no link.

## Page widths

The site has a maximum width, so a page does not stretch across a wide
screen (ORC-428). Ethan chose these rules in a decision round.

* **The block:** the rail and the page column are one block. The page
  column is 1200px wide at most, so the block is 1444px wide at most
  (200px rail, 28px and 16px of page margin). On a wider window the block
  is centered, and the window around it is the desk: `--desk`, with a
  hairline and a soft shadow at the edge of the block. The paper and its
  grain show only in the block. At 1444px and narrower the block fills the
  window and no desk shows. In dark mode the paper is black, so the desk
  is a little lighter than the paper, not darker.
* **Three widths:** each page names one width for its page block. The
  page block holds the alert notes and the page.
  * **Text, 720px:** forms, settings and pages of prose. Home, Import,
    the guide to moving from Dungeon Master's Vault, Preferences, the
    homebrew forms, Review interactivity, the first page of the Compendium, a
    Compendium entry, and Not found.
  * **Standard, 960px:** lists and the sheet. Characters, My Content, a
    pack page, the sheet, the 2024 rules preview, and a Compendium list
    other than spells.
  * **Full, the whole column:** wide tables and the builder. The builder,
    the Compendium spells list, and the UI gallery.
* **At the left:** a page that is narrower than the column sits at the
  left of the column, next to the margin rule. All pages start at the same
  left edge, so the title and the Back button do not move when the user
  changes pages.
* **A header row is as wide as the block under it.** Some rows have an
  action at their end: a search box, Export and Delete, the sheet buttons.
  That action ends where the content that it acts on ends. It does not end
  at the edge of the window.
* **Inside the page block,** a part can be narrower than the block, for
  example a paragraph at about 36rem. A part is never wider than the
  block.
* **How a page names its width:** each route of a page has a handle with
  its width (`page("text")` in `routes.tsx`). A route can pick the width
  from the address, as the Compendium lists do. The `Shell` takes the width
  as its `width` prop. A new page names its width.
* On a narrow page (680px and below) the rail is the top strip, and the
  page block has the full width of the page.
* A side panel (for example the Spells panel) and a dialog open over the
  window, not over the block, so a side panel stays at the right edge of
  the window.

## The title of the browser tab

The title of the browser tab names the page, then the app (ORC-512).
Ethan chose this rule in the round `page-passes-follow-ups-round-1`,
question 5.

* **The form:** the page title, a space, a hyphen-minus, a space, then
  "Alchemy 5e". For example "Characters - Alchemy 5e" and "Preferences -
  Alchemy 5e". The name of the app is one constant, `APP_NAME`.
* **Home** has the name of the app only: "Alchemy 5e". `index.html` has
  this title too, so the tab shows it before the app starts.
* **The page title is the h1.** The tab does not give a page a second
  name. A Compendium list has the name of the list ("Spells - Alchemy
  5e"), and the guide has "Moving from Dungeon Master's Vault - Alchemy
  5e".
* **A page of one thing names it.** The sheet and the builder have the
  name of the character ("Mira Vale - Alchemy 5e"). Thus the two pages of
  one character have the same title. A character with no name has
  "Unnamed character", as in the Characters list. A Compendium entry has
  the name of the entry ("Fireball - Alchemy 5e"). A pack page has the
  name of the pack, and Review interactivity has its h1 ("Review interactivity: Tome of
  Tricks - Alchemy 5e").
* **A homebrew form** has its h1: "New race - Alchemy 5e", "Edit spell:
  Fireball - Alchemy 5e".
* **A Not found page** has the heading of its frame, for example "Page not
  found - Alchemy 5e" and "Character not found - Alchemy 5e". A page that
  fails to load has "Page failed to load - Alchemy 5e" when its title
  shows.
* **While a page loads:** a page that loads its data before it has a name
  has the title of its route. A route with no fixed title gives "Alchemy
  5e". The title of the page before never stays on the next page. A new
  address is a new path, a new search, or a move with Back or Forward.
* **How a page names its title:** a page with a fixed h1 names it in the
  handle of its route (`page("text", "Import")` in `routes.tsx`). A page
  with a title from its data calls `usePageTitle(text)`
  (`components/page-title.ts`) with the text of its h1, and only when the
  text is for the current address. The shell alone sets the tab title: the
  text that a page gives for the current address, else the title of the
  route. A text that a page gave for an address before does not apply. A
  new page names its title.
* **A page in a page:** when a page and a page in it both give a text, the
  inner page wins. When the inner page takes its text away, the outer page
  has the title again.

Scenarios:

* **When** the user opens the Characters page, **then** the tab title is
  "Characters - Alchemy 5e".
* **When** the user opens Home, **then** the tab title is "Alchemy 5e".
* **When** the user opens the Compendium entry of Fireball, **then** the
  tab title is "Fireball - Alchemy 5e".
* **Given** a character with the name Mira Vale, **when** the user opens
  its sheet or the builder, **then** the tab title is "Mira Vale - Alchemy
  5e".
* **Given** a character with no name, **when** the user opens its sheet,
  **then** the tab title is "Unnamed character - Alchemy 5e".
* **When** the user opens the Compendium list of spells, **then** the tab
  title is "Spells - Alchemy 5e".
* **When** the user opens the form of a new race, **then** the tab title
  is "New race - Alchemy 5e".
* **Given** a homebrew spell with the name Fireball, **when** the user
  opens its edit form, **then** the tab title is "Edit spell: Fireball -
  Alchemy 5e".
* **When** the user opens an address that the app does not have, **then**
  the tab title is "Page not found - Alchemy 5e".
* **Given** a page that fails to load, **when** its title shows, **then**
  the tab title is "Page failed to load - Alchemy 5e".
* **Given** the sheet of Mira Vale, **when** the user opens the sheet of
  another character and the character is not open yet, **then** the tab
  title is "Alchemy 5e", not "Mira Vale - Alchemy 5e".
* **Given** the sheet of a character that is not found, **when** the user
  opens the sheet of another character, **then** the tab title is never
  "Character not found - Alchemy 5e", and at the end it is the name of
  the character.
* **Given** a page with a title from its data, **when** the user opens an
  address with a different search and the page has no name yet, **then**
  the tab title is not the title of the search before.
* **Given** a page in a page that both give a text, **when** the page
  shows, **then** the tab title is the text of the inner page.

## Logo

The logo is the potion only. Ethan drew it as 16 × 16 pixel art. The
current art is the outlined bottle (ORC-208, `logo-swirl/bottle.png` in the
project files). Copy it into `packages/app/public/`. Render every size as a
whole power-of-two scale with nearest-neighbor scaling
(`image-rendering: pixelated`).

| Slot | Size | Scale | Swirl |
|---|---|---|---|
| Browser tab favicon | 16, 32 | 1×, 2× | No |
| Rail header mark | 32 | 2× | Yes |
| Home page title row | 64 | 4× | Yes |
| Home screen and install icon | 256, 512 | 16×, 32× | No |

The liquid swirls in the rail mark and in the Home title row (ORC-208,
variant B, "Soft spiral"). The rules are:

* The swirl is `potion-swirl.png`, a row of twelve 16 × 16 frames. CSS shows
  one whole frame at a time, and one loop takes 2.4 seconds.
* Only the liquid changes. A faint light arm in the shape of a spiral turns
  through the liquid, on top of the shading of the art. It makes a pixel
  lighter or darker by 10 of 255 at most. The glass, the highlights and the
  cork do not change.
* Under `prefers-reduced-motion: reduce`, the logo does not move and shows
  the art as drawn.
* `packages/app/scripts/potion-swirl.py` makes the frames from
  `potion-16.png`.

The ingot and the lead-to-gold animation are not in M8.

# Home page

Variant C (ORC-150). `/` is always Home, inside the shell. The character
list moves to `/characters`, and the Characters tab links there.

One column, top to bottom:

1. The title row: the potion at 64px on the same line as the "Alchemy 5E"
   wordmark, `clamp(52px, 10vw, 84px)`.
2. The tagline: "Build and play your D&D 5e character sheets."
3. The buttons: New character (solid), Random character, Import from
   Dungeon Master's Vault.
4. Three facts, as a list with square marks: build step by step or roll a
   random character; import characters and content from Dungeon Master's
   Vault; no account necessary, export at any time.
5. The beta note: the line "Welcome to the Beta!" in the tagline style,
   then a second list with square marks. Its four lines say:
   * Many features are in progress.
   * A community hub for updates comes later.
   * Characters and content stay only in this browser, so export them when
     necessary.
   * Make a random character to see the character sheet.

   The note has no condition. Every build shows it.
6. Recent characters: the three most recent, in the character-list row
   style, then a link "All characters (n)". With no characters, an empty
   note says "Characters you make or import show here."

**Mug stain:** one coffee ring, about 240px, to the right of the facts and
over the top of Recent characters. It is behind the page content and never
blocks a control. Ship the prototype's SVG as one replaceable file. Ethan
will draw the real stain.

# Characters page

ORC-484. Route `/characters`, linked from the yellow Characters tab. The
page has the Standard width.

* **The title:** "Characters", a page title.
* **The action row:** one row that wraps, 16px under the title. In order:
  New character and Random character (buttons), then "Import homebrew and
  characters" and "Export all characters and homebrew" (links with their icons). The row
  is aligned on the baseline of its text.
* **The note of Export all characters and homebrew:** one line of its own under the row,
  15px, `--ink-muted`, 720px wide at most. A message of the export shows
  on a line under the note.
* **The list:** 24px under the note, with a 1.5px `--rule-strong` line
  above the first row. The rows are in the order of the names that they
  show, so a character with no name is at "Unnamed character".
* **The character-list row:** a `--rule` hairline under it and 10px of
  padding above and below. The name is a link to the sheet, Newsreader
  19px, weight 500, with an underline. Under it, the race and the
  classes are 14.5px in `--ink-muted`. A character with no race and no
  class has only its name. Home shows this row with no actions, no tape,
  no photo and no sticker, and with no fill.
* **The style of the character on its row** (ORC-652): the tape, and the
  photo or the sticker, by the rules in
  [Notebook look § The Characters page](notebook.md#the-characters-page).
  Narrower than 375px, the gaps in the row are 8px in place of 14px, so the
  name has more width.
* **The actions of a row:** Export and Delete, link buttons at the end of
  the row. On a page narrower than 600px they stand one over the other,
  Export first, so the name has the width.
* **A long name** wraps in its row, also a name with no space. The page
  does not scroll sideways.
* **A message of a row,** for example why an export or a delete failed,
  shows on a line of its own under the row, so the actions keep their
  place.
* **With no characters,** the list is the line "No characters yet. Make a
  new character, or import a character file."

# Preferences page

ORC-149, ORC-490. Route `/preferences`, linked from the orange Preferences
tab. The page has the Text width.

* **The title:** "Preferences", a page title.
* **A section:** its title is a section title on a rule (`SectionRule`),
  and the title names the section. The first section is 24px under the
  title. A later section is 32px under the section before it.
* **A control with a label** has its label above it in Inter caps
  (`FieldLabel`), as in a form.
* The section "Appearance" has one Select, with the label "Theme":
  Light, Dark, Match System. Match System is the default. A change
  applies at once. There is no Save button.
* Under the Select is the checkbox "Show dotted background" (ORC-644). It
  is on by default, and it turns the [dots](#app-shell) of every page on or
  off.
* Below it is the checkbox "Show tape accents on the character sheet"
  (ORC-646). It is on by default. While it is off, the sheet has no strip
  of [tape](#paper-patterns), and the open tab of Features & traits has the
  ink line.
* Later options get their own sections below "Appearance".
* "Experimental" is the last section (ORC-308). It holds features that
  are not finished, under the note "Features that are not finished. They
  can change or break." The note is 15px in `--ink-muted`. Its one
  option is the checkbox "Show the 2024 rules preview page". While it is
  checked, the link "Open the 2024 rules preview" goes to `/dev/2024`.
  The section stays until the 2024 rules are a normal part of the app.
  The link "UI gallery" goes to `/dev/ui` (ORC-417) and always shows. The
  checkbox and the links are one column, 12px apart.
* The page uses `useThemePreference()`, `useDots()`, `useSheetTape()`
  and `usePreview2024()`. It does not touch `localStorage` itself. Another
  open tab changes at once, with no alert note.
* `/account` stays free for Demiplane.
* In M8 the choice is stored in this browser only. When Demiplane comes, it
  also syncs with the user's account. The `localStorage` copy stays,
  because the head script must read it before first paint.
* Preferences are never exported, in an `.orcbrew` file or a DMV export.

# Not found page

ORC-490. The page for a thing that is not there: an address that the app
does not have, a character that the browser does not have, and an entry
that is not in the Compendium. The component is `NotFound`. The page has
the width of the page that the address asked for.

* **The frame:** the Back button, then the heading as a page title, 20px
  under the button, then the text, 12px under the title. The button and
  the title are where a Compendium entry and a Compendium list have
  them. Thus they do not move when the user comes from such a page.
* **The Back button** is a button link with the left arrow. It opens the
  list that the thing is in: "Back to characters" by default, or the
  list of the type in the Compendium.
* **The text** is 36rem wide at most, with 12px between its paragraphs. A
  long name with no space, for example the name of a pack, wraps in the
  title and in the text. The page does not scroll sideways.
* **An address that the app does not have:** the heading is "Page not
  found", and the text is "Alchemy 5e has no page at this address." The
  2024 rules preview shows this page while the preview is off. The
  Compendium shows it for a type word that it does not have, with the
  button "Back to Compendium".
* **A character that the browser does not have** (`/sheet/<id>` and
  `/build/<id>`): the heading is "Character not found". A link to a sheet
  from another person gives this page, so the text says why and what to
  do:

  > This browser does not have a character with this address. Each
  > person keeps their characters in their own browser, so a link to a
  > character opens only in the browser that has it. The character was
  > possibly deleted.
  >
  > To open a character here, export it in the browser that has it, then
  > import the file on the Import page.

  "Import page" is a link to `/import`.
* **A character that the browser cannot read:** the heading is "The
  character could not be read from this browser", with no text.
* **An entry that is not in the Compendium** has its own headings and
  texts. `docs/design/compendium.md`, "An entry that is not there", gives
  them.
* **A pack that is not stored** (`/content/pack/<pack>` and
  `/content/review-interactivity/<pack>`, ORC-491): the heading is "There is no
  pack {name}", the text is "The pack was possibly deleted from this
  browser.", and the button is "Back to My Content". The Review interactivity page
  of a pack with no rows has the same frame.
* **A homebrew item that is not there** (`/content/edit/...`, ORC-512):
  the form uses the frame, with no text. The heading is "There is no
  {type} {key}", or "There is no {type} {key} in the pack {pack}" for an
  item of a pack. A type that has no form gives the heading "There is no
  form for this content type". The button is "Back to My Content".

# A page that fails to load

ORC-544. A page fails when the file of a lazy page does not load, or when
the page has an error while it shows. The usual cause is a tab that runs
an old build. Each build gives new names to its files, and a deploy
removes the files of the build before it. The tab then asks for a file
that is not on the server. The component is `PageError`, the error
element of each page.

The rules apply to the load of a page. A file that fails to load after
the page is open, for example the rules engine or an SRD list, does not
reload the tab. A reload there can lose text that the user typed in a
form.

The section is here and not in the [Page rules](page-rules.md), because
the [Not found page](#not-found-page), the other page for a thing that
did not open, is here.

## The reload for a newer build

When a page fails and a newer build is on the server, the app reloads
the tab at the address of the failed page. The page block shows nothing
until the reload.

* The app finds a newer build when `index.html` on the server names an
  entry script that is not the entry script of the tab.
* The app saves the pending changes of the open character before the
  reload. Thus the browser does not ask the user before it leaves the
  page.

Scenarios:

* **Given** a tab that runs an old build, **when** the user opens the
  Compendium and its file is not on the server, **then** the tab reloads
  and shows the Compendium.

## One reload for each build

The tab keeps the build that it reloaded from in `sessionStorage`. If a
reload gives the same build again, the app does not reload a second
time. If `sessionStorage` cannot be written, the app does not reload.

Scenarios:

* **Given** a tab that already reloaded from its build, **when** a page
  fails again, **then** the tab does not reload a second time, and the
  page shows the title "Page failed to load" and the button "Reload
  this page".

## The title and the button

When the app does not reload, the page block shows the title "Page
failed to load" as a page title, and the ghost button "Reload this
page" 12px under it. The rail and the tabs stay, so the user can open
another page. The app does not reload in these cases:

* The server has the build of the tab.
* The server does not answer in 4 seconds, or its answer is not a page of
  the app.
* The reload started and the tab is still there after 3 seconds, because
  the user stopped it.

Scenarios:

* **Given** the server has the build of the tab, **when** the file of a
  page does not load, **then** the page shows the title "Page
  failed to load" and the button "Reload this page", and the tab does not
  reload.
* **Given** the server does not answer, **when** a page fails, **then**
  the tab does not reload.
* **When** a page throws while it shows and no newer build is on the
  server, **then** the page shows the title "Page failed to load"
  and the button "Reload this page".
* **Given** a reload that the user stopped, **when** 3 seconds pass,
  **then** the page shows the title "Page failed to load" and the
  button "Reload this page".

# Character sheet

Layout F (ORC-145, ORC-153). Two columns at about 1 : 2, max width 960px.
The sheet is a standard-width page, at the left of the page column (see
[Page widths](#page-widths)).
Labels are under values. Under 720px, the sections go in tabs (see Small
screens and motion).

## Action row

One row of buttons above the sheet header (ORC-174). The builder has the
same row.

* On the left, "Back to List", a ghost button. It always goes to
  `/characters`. When the row is narrower than 720px, it shows "Back". Its
  accessible name stays "Back to List".
* When the row is narrower than 720px, "Unsaved changes" shows "Unsaved".
  Screen readers still read "Unsaved changes". At 390px the row of the
  builder stays on one line, and the row of the sheet takes two lines
  (ORC-600).
* On the right, from left to right: the save status in muted text ("Saved"
  or "Unsaved changes"), then a ghost Save button. Save is the same size as
  the other buttons, and shows only while there are unsaved changes.
* Each change keeps its draft at once, so the status says "Saved" once the
  draft is written, on the sheet and in the builder (ORC-488). "Unsaved
  changes" and Save show only when a save, or the write of the draft,
  fails. See [How a sheet change saves](spells-panel.md#how-a-sheet-change-saves).
* A move to another page starts the save of the pending changes at once,
  so Done and "Go to the sheet" do not wait 7.5 s for it (ORC-488).
* The page actions come after Save. On the sheet, they are a Rest button
  with the moon icon, a ghost Level up button with the `up` icon, a ghost
  Edit (to the builder) and a ghost Export.
  The action row has no solid button (ORC-485). Rest opens a menu with Short
  rest, Long rest and Dawn recharge. Narrower than
  720px, the buttons after the save status (Save, Rest, Level up, Edit and
  Export) show their labels only (ORC-318). On a phone the row takes two
  lines, because Level up does not fit beside the other buttons (ORC-600).
  Narrower than 720px, each button of the row is 40px tall
  (ORC-485). The builder uses the same row, so its buttons are also 40px
  tall there. See the
  [Sheet interactivity spec](sheet-interactivity.md#rests). In the
  builder, there is a ghost Done (to the sheet), so each step has one
  solid button: Next, or "Go to the sheet" on the last step (ORC-488).
* Back to List, Edit and Done are links with the look of buttons
  (`ButtonLink`). Export is a button.
* A draft found when a character opens saves at once, with no note. Only
  when that save fails does a blue info note under the row say that the
  unsaved changes were recovered (ORC-488).
* Why an export failed shows as an alert line under the row, not in it,
  so the buttons of the row do not move (ORC-137). In the character list, it shows
  on a line under the character's row, after Export and Delete.

## Header

* A name box with the height of one line at the largest name size. A long
  name gets smaller to fit on one line. When the name is small enough that
  two lines fit in the box, it can wrap to two lines. The box does not grow.
  A name does not break inside a word. A long word gets smaller down to
  12px, and the box cuts off the part that does not fit.
  The sticker of the character is at the right end of the box, 48px and
  turned by 7 degrees, and the name has the width that is left (ORC-647).
* A details box with class & level, background and race. Background and
  race get the width of their values, up to a fifth of the sheet each. Class
  gets the rest (ORC-176). Each value stays on one line and truncates with an
  ellipsis when there is no more space. A hover shows the whole value.
  An empty value, for example a character with no race, shows "—" in
  `--ink-muted` on a rule of at least 6rem, so the field does not shrink to
  the width of its label (ORC-485).
* The name size is computed from the width of the name, not found by a
  step for each pixel. Each step costs one layout, and a long name froze a
  phone for seconds (ORC-485).

## Left column

The left column is at least 320px wide.

Each bonus and modifier on the sheet has a sign (ORC-485). Zero is "+0". A
negative number has the minus sign U+2212, not a hyphen: "−1". Damage dice
use the same rule: "1d4−1". The builder uses the same rule.

* Six ability boxes, labelled STR, DEX, CON, INT, WIS, CHA (13px Inter caps,
  10px between label and modifier). Each box is 10 : 9. When the boxes are
  in three columns, the height comes from the sheet width, not from
  `aspect-ratio`: the ratio in the sheet container made each layout cost
  about 40ms (ORC-485). The score is in the oval. Each box is a button that
  puts the highlighter on the saving throw and the skills of its ability.
* Inspiration and proficiency bonus. The Inspiration box is a button, and
  it shows the sticker of The Star when the character has inspiration
  (ORC-647).
* Saving throws and skills, one line each, with square proficiency
  marks. The space between the bonus and the name is 6px wider than a
  word space, for [the form mark](#the-form-mark) (ORC-659). Expertise
  is a ring around the filled square, as on the paper sheet, with
  "Expertise" as its accessible name. There is no "expertise" text tag
  (ORC-176). The ability tag after a skill is Inter caps in the label
  size, 10.5px (ORC-485). The tags "worn" and "not proficient", and the
  qualifier under the speed, have the same size. There is no underline
  under a bonus.
* **Disadvantage mark** (ORC-500): "DIS" in Inter caps, 10.5px, weight
  600, in `--danger`, after the text of a save or a skill line, and after
  the "To hit" number of a row of Attacks. The highlighter does not go
  behind it. Its name for a screen reader is
  "Disadvantage:" and the causes. It is one app part,
  `DisadvantageMark`, which each row of a roll uses, for example the
  attack cantrips in Attacks. The
  [Sheet interactivity spec](sheet-interactivity.md#marks-on-the-sheet)
  gives when it shows.
* Passive perception.
* **Equipment**, with one **Gold** box floated in its top-right corner. The
  Gold box shows all coins (`cp`, `sp`, `ep`, `gp`, `pp` treasure items)
  converted to gold pieces. Other treasure stays in the list.

  The [Inventory spec](inventory.md#the-equipment-box) gives the
  behaviour of the box: the order of the lines, the scroll after 20
  lines, and what each door of the footer opens (ORC-561). This section gives
  the look.

  * **The group Equipped.** The small label "Equipped" is above the
    equipped items, and an ink rule is below them.
  * **A line.** The name and the quantity: "Torch ×10" (ORC-485). At the
    right end is the count of the uses or the Use button (see
    [Use bubble](#use-bubble)). On a phone, a line is 40px high, and the
    name has the dotted line of a [touch mark](#touch-marks). A custom
    item with a blank name shows as "Unnamed item".
  * **The columns.** The lines are in one column or in two columns
    (ORC-498). In one column, the lines wrap beside the Gold box, then
    run the full width under it. In two columns, the lines go down the
    first column, then down the second column under the Gold box. The
    first column has half the lines plus one, because the Gold box is
    about two lines tall. The order in the DOM is the same in the two
    layouts. On the two-column sheet, the
    [column balance](#column-balance) chooses one or two Equipment
    columns. The phone tabs and the builder preview in one column always
    use one Equipment column. In two columns, a long name wraps, and a
    long word breaks, in the half column of about 143px.
  * **The footer** stays in view below the list. "+ Add item" is the
    dashed button of "+ Add condition", with the full width of its row
    and its label at the left. The weight line has "Weight" and
    "96 / 135 lb."; the mark ("Over capacity") is before the numbers, in
    `--danger` small caps. The line stays one line. The link "Inventory"
    is at the end of the label row, thus the box has the same height with
    a mark and with none (ORC-570).
  * **The Gold box** is a button with the hover ring, and the corner mark
    on a touch screen.
* **Other proficiencies & languages.**
* **Defenses** (resistances and immunities), shown only when the character
  has any.
* **AC by armor**, a table of the AC with each armor the character has. The
  row whose AC shows in the Armor Class box has a check mark and bold text, and
  the worn pair has the tag "worn". The key "✓ In the Armor Class box", in the label
  style, is at the end of the label row (ORC-485).

The last three parts can move under the right column. See
[Column balance](#column-balance).

The [Sheet interactivity spec](sheet-interactivity.md) has the rules for
the ability highlight, inspiration and the Show AC for menu.

## Column balance

The two columns of layout F end near the same height (ORC-498). When the
right column is shorter, the last parts of the left column move under
it. The movable parts are Other proficiencies & languages, Defenses and
AC by armor, in that order. The other parts do not move. The balance
also chooses one or two columns for the Equipment list
([Left column](#left-column)). Two columns make the left column shorter.

* **The order.** The last movable part moves first: AC by armor, then
  Defenses, then Other proficiencies. Thus each column keeps the order of
  its parts. The moved parts go after Notes, in the order of the list.
* **The count.** The sheet measures the two columns without the movable
  parts, and the height of each movable part. It moves the count of parts
  that gives the smallest difference between the two column bottoms. On a
  tie, the smaller count wins. When the right column is already the taller
  one, no part moves.
* **The Equipment columns.** The sheet measures the Equipment list in two
  columns and in one column. For each layout it finds the count of moved
  parts as above. It uses the layout that gives the smaller difference
  between the column bottoms. On a tie, two columns win. A short list has
  the same height in the two layouts, thus it gets two columns.
* **When it decides.** The sheet decides when it opens, when the fonts are
  ready, and when the width of the columns changes. A change of level, or
  of the set of movable parts, also decides again. In the builder preview,
  each change of the character decides again. To decide, the sheet puts
  all the parts in the left column and measures them with two Equipment
  columns, then with one. It does this before the screen shows them, so
  no part jumps.
* **No layout shift.** A play change, for example a condition or a change
  of hit points, does not decide again. A change of a column height alone,
  for example a closed entry in Features & traits, also does not. Thus a
  part does not jump between the columns while the user plays, and a part
  does not move back and forth ([Sheet interactivity spec, "No layout
  shift"](sheet-interactivity.md#no-layout-shift)). A change of the window
  height alone also does not decide again.
* **Width.** A moved part has the width of the right column. Its fields
  and its table use the full width.
* **Reading order.** A moved part is after Notes in the DOM. The reading
  order and the Tab order are the same as the order on the screen.
* **Narrow sheets.** Under 720px the sheet uses tabs, and no part moves
  ([Phone layout](#phone-layout)). The builder preview in one column also
  keeps the parts in their place. These sheets use one Equipment column.

At 1440px, the left column of fighter-1 ended 954px below the right
column. With AC by armor and Other proficiencies under the right column,
it ended 282px below. With two Equipment columns, it ends 68px below.

When the right column is taller, no part moves, and the empty area is
under the left column. Then one Equipment column makes the left column
longer. At 1440px, wizard-20 gets one Equipment column, and the empty
area is 347px. With two columns, it was 534px. The Equipment list of the
Life cleric 9 is short, thus it gets two columns, and the area is 336px.

## Right column

* A shaded panel with AC (in a shield shape), initiative and speed, each
  sized to its content (at least 96px) and spaced evenly. Each label is at
  the bottom of its box, so a taller box does not move the other labels.
  Each value is at the top of its box, so the three values are on one
  line. Initiative and Speed have the bottom space of the shield, so the
  three labels are on one line (ORC-485).
* Speed: only the first speed's number is large ("60 ft."). Its qualifier
  ("UNARMORED") is small Inter caps under it. Other speeds (armored, swim,
  fly) are small lines under that (ORC-176).
* Speed with no race: the number is "—", and the caption is "No race" in
  `--ink-muted`, in the place of the qualifier (ORC-485). The sheet does
  not show a speed of "0 ft." that only comes from the missing race. A
  condition caption takes the place of "No race".
* The AC box is a button that opens the menu "Show AC for" (the AC
  pick, ORC-486).
* A caption in red caps under the speed gives the cause when a condition
  or exhaustion changes it. While the character is dead, the speed is
  "—" with the caption "DEAD" (ORC-486).
* Hit points: temporary on the left, then current / max on the right. Each
  part is a button that opens a popup. When the record has no current HP,
  show the max as the current value. At 0, the current number is
  `--caution`. The caption "MAXIMUM HALVED · EXHAUSTION" shows under the
  box at exhaustion level 4, in a space of one line that the box keeps.
  It is 10.5px, as the other labels, with a letter spacing of −0.02em so
  that it fits beside three digits of temporary hit points at 1280px
  (ORC-486). The caption does not wrap. Where the part is narrow, it runs
  into the padding on both sides, and in a vitals panel narrower than
  330px its letter spacing is −0.03em.
  In the form of a creature (ORC-659) the box has a third part after a
  `--rule` line: the normal hit points as text, 17px, with the label
  "Normal HP". The current / max number has smaller digits when it has
  no space: 22px from a maximum of 100 in a panel narrower than 330px or
  of 600px or more, and 24px with the caption, which then has two lines.
  The box keeps its height.
* Hit dice: a button with the dice left for each die size ("3 / 5" and
  "d10") and the "Hit dice" label. It opens a popup.
* Death saves: two rows of three slot circles, successes `--success` and
  failures `--caution`. The "Death saves" label is at the bottom, and the
  two rows fill the space above it. The circles change. A Stable tag
  (10.5px) shows beside the label, and a Dead label takes the place of the
  failure circles. The words of the label are a button that opens the
  rules, and the Dead label is a button that opens the cause (ORC-486).
* Hit points popup: **Damage** is a solid button, because it is the
  action of most turns (ORC-486). Hit points popup and Hit dice popup: narrower than
  720px, the buttons are 40px tall.
* **Conditions and statuses**, a box in a row under the hit points. It holds
  tokens for the concentration mark, the conditions and exhaustion, and
  the button "+ Add condition".
* The panel has no status line. A **status toast** at the top centre
  of the screen says what the last action changed, and shows the
  concentration note (ORC-326). It takes no space in the sheet. The
  [Sheet interactivity spec](sheet-interactivity.md) has the rules for
  each control of this panel and for the toast.
* **Attacks**, as a table. The numbers do not wrap: on a phone under
  390px, a cell breaks only between the dice and the damage type, between
  the save and its DC, and in a small line (ORC-669). On a sheet of 840px
  or wider, a note that does not fit after the damage goes to the next
  line as a whole. The columns are
  Name, "To hit" ("+11") and Damage, at all widths. There is no
  "Proficient?" column: a weapon that is not proficient has the tag "not
  proficient" after its name (ORC-485). The "To hit" cell keeps the space
  of the disadvantage mark (ORC-500).
  * **Damage.** An attack shows its damage dice and damage type ("2d6+5
    Slashing") in a "Damage" column. A 2024 attack also shows its mastery
    property as a tag after the weapon name (ORC-238). A 2014 attack
    takes its dice from the content lists (ORC-105). A versatile weapon
    shows its damage in two hands after that: "(1d10+5 two-handed)". A
    weapon that the character can use in the off hand shows its off-hand
    damage: "(off-hand 1d6)" (ORC-485). A weapon with no dice shows the
    off-hand modifier: "(off-hand +0)".

    The name of a magical damage type is in its color (ORC-649):
    [Damage types in color](notebook.md#damage-types-in-color) lists the
    ten colors, `--damage-…` tokens in the CSS of the app
    (`sheet-colors.css`).

    A magic weapon with a magical damage type, such as the radiant of the
    Sun Blade, shows that type in the place of the type of the weapon. A
    weapon with no dice, such as the Net, shows its damage modifier in
    the column. When no attack has dice, the column is "Damage modifier".
  * **Attack cantrips**, such as Sacred Flame, have rows in the table
    (ORC-497). A cantrip is an attack when the engine data of the spell
    has a spell attack roll (`attack-roll?`), or when its text names a
    save and gives damage. Leveled attack spells, such as Spiritual
    Weapon, have no row. The cantrip rows come after the weapon rows. The
    Attacks box shows when the character has only attack cantrips. The
    2024 sheet has no cantrip rows yet.

    A cantrip row shows the spell attack bonus ("+7") in "To hit", with
    the disadvantage mark as a weapon row. A save cantrip shows the save
    and the spell save DC in "To hit", "DEX DC 15", with no mark, because
    the save is the roll of the target. The damage is the dice for the
    character level, with more dice at levels 5, 11 and 17: "2d8 Radiant".
    Eldritch Blast shows the dice of one beam and the number of beams:
    "1d10 Force (2 beams)". A cantrip takes the numbers of the class that
    knows it. A cantrip of a source with no caster numbers, such as a race
    cantrip, has no row.

    In a form (ORC-662), the attacks of the creature are the first rows.
    The rest of the text of an attack is in 13px `--ink-muted` under its
    numbers, across the columns, with no line between the two. The other
    actions are under the table in the form of the stat block. A limited
    action has its circles after its name, 15px, in the blue of the uses.
  * **Critical hits** (ORC-593). When a weapon attack is a critical hit on
    a roll lower than 20, as for a Champion, a line under the table says
    which rolls: "Critical Hit with Weapons: 19 or 20 on the d20", or "18
    to 20 on the d20". It comes after "Number of Attacks". With a critical
    hit on 20 only, there is no line. A character with no attack has no
    Attacks box, so also no line. It is the same in the two editions.

    Scenarios:

    * **When** a Champion with a weapon is at Fighter level 5, **then**
      the line says "19 or 20 on the d20".
    * **When** a Champion with a weapon is at Fighter level 15, **then**
      the line says "18 to 20 on the d20".
    * **When** a Fighter is at level 2, **then** the line does not show.
* **Names.** The 2014 sheet takes the name of an item and of a language
  from the content lists of the engine, from the custom magic items and
  from the languages of the loaded packs (ORC-105): "Crossbow, light",
  not "Crossbow Light". A key that none of them has shows the name made
  from the key. The small lists load with the engine. The magic item
  list loads only for a character that carries a magic item, and until
  it loads the magic items show the names made from their keys. The
  [Spells panel spec](spells-panel.md) has the rule for spell names.
* **Spellcasting** (see below).
* **Features & traits.** Each feature's name is on its own line above its
  text. Limited-use features sit in a use bubble. A pack feature goes to
  Actions, Bonus Actions or Reactions by its type. A feature of a 2024
  feat has the feat category after its name, in small `--ink-muted` Inter
  ("Origin feat"). When the feature name is not the feat name, the feat
  name comes first ("Grappler, General feat") (ORC-238). See
  [Homebrew forms spec, "On the sheet"](homebrew-forms.md#on-the-sheet).
  The [Features and traits spec](features-and-traits.md) has the rules
  of the tabs and of the closed entries.
  * **The tab row** (ORC-472) is at the top of the box: the tab names in
    11px Inter small caps, `--ink-muted`, on a 1px `--rule-strong` rule.
    The open tab is in ink, with a 10px strip of the tape of the character
    under its name, or a 2px ink line that covers the rule while the tape
    is off (ORC-646). The row is one line and does not wrap. The tabs that
    do not fit go in a **More** menu at the end of the row. When the open
    tab is in the menu, the More button shows its name. The text of a name
    is cut at 128px with three dots, and its title is the full name. The
    tab of a form keeps its full name, at most the width of the row
    (ORC-662).
  * **The tab of a form** (ORC-662) has the name of the creature in 24px
    semibold and its size, type and alignment in 15px italic, with "Turn
    back" at the right. "Unmerged items" is one line in 13.5px semibold
    Inter with a chevron. Then comes [the stat block](#the-stat-block).
  * **An entry with no effect in a form** (ORC-662) has its text and its
    controls in `--ink-muted`. An item that merged into the form also has
    the box tag "Merged" after its name. In a replacing form, the line
    "Your class features, race traits and feats have no effect in this
    form." is at the top of the tab, in 13px muted Inter.
  * **The All tab** has six sections, each with a small caps heading on a
    rule: Resources (one bubble for each count), Items, Actions, Bonus
    Actions, Reactions, and Features, Traits, and Feats.
  * **The other tabs** are a tab for each class, Race (Species in 2024),
    Background, Feats, Items and Other. A tab with no entry does not show.
    In a class tab, a resource shows as a resource group, with its options on
    the blue line (see [Use bubble](#use-bubble)). A pick group has the
    name of the selection in bold, and its options below it on a 1.5px
    `--rule-strong` line at the left. An option below a group heading has
    its short name.
  * **The type mark.** In a tab other than All, an action, a bonus action
    or a reaction has a letter square after its name: "A", "BA" or "R" in
    10.5px bold Inter, in a 17px square with a 1.5px ink border, a small
    radius and the `--paper-raised` fill. Its title and its accessible name
    are the word ("Bonus action").
  * **Closed entries** (ORC-473). A chevron before the name of each entry,
    group and option closes and opens it. A click on the name does the
    same. Under a mouse, the name gets a line under it on hover
    (ORC-481). The text starts below the name, past the chevron. A
    closed entry shows its name, its type mark, its uses, its rest type and its cost
    button. A closed resource shows its name and its count only. A closed
    pick group shows only its heading. A closed option is one line.
    When the name opens something, as the name of an item opens the
    Inventory (ORC-562), the name is a button of its own, and the chevron
    alone closes the row. On a screen with no hover, that name has the
    dotted touch mark.
  * **The box height.** On a wide sheet the box is at most the height of
    the window, and at least 400px. The tab row stays at the top and the
    footer at the bottom, and only the list between them scrolls. The
    heading of a section, the bubble of a resource group and the heading
    of a pick group stick at the top of the list on the fill of the box,
    while the list moves below them. On a phone the box has no maximum
    height, and the page scrolls ([Phone layout](#phone-layout)).
  * **The footer** is the label row under the list. At the end of the row
    are two link buttons in 11px Inter, **Close all** and **Open all**.
    The builder preview and the 2024
    sheet have no footer: there, the chevrons change the view only.
    At the start of the row is the link button **Organize** (ORC-474).
  * **The Organize mode** (ORC-474). Under the tab row is the status line:
    12.5px Inter on the `--panel` fill, with a small radius, at least 36px
    high. Each tab item is a short row (`MoveList`): a 1px `--rule-strong`
    border with a 4px radius on `--paper-raised`, at least 36px high, with
    the grip (six `--ink-muted` dots) at the left, the name in bold and its
    type mark, and two small ghost buttons with the up and down pixel icons
    at the right. The options of a group are short rows below it, on a
    1.5px `--rule-strong` line at the left. During a drag the row is at
    half opacity, and a 2px ink line shows where it goes. The footer has
    a small solid **Done** button at its end, and no Close all or Open all.
  * **The controls of the tabs** (ORC-475). In the mode only, a plus (the
    `plus` pixel icon, `--ink-muted`, `--ink` on hover) is at the end of
    the tab row on its rule (the `end` slot of `TabRow`), after the More
    button. It opens the narrow dialog **New tab**. A user tab has a small
    ghost **Add entries** button with the plus at the end of the status
    line, and each of its short rows has a small ghost **Remove** button
    before the arrows. The start of the footer has the link buttons **Edit
    tabs** and **Reset**; Reset is muted while it is disabled. The message
    of a tab name is the field error, in the space under the field that the
    field keeps for it.
  * **The Edit tabs dialog** (ORC-475): a narrow dialog with an X and a
    solid **Done**. All is the first row, on the `--panel` fill with the
    label "Always first" and no control. The other tabs are short rows of
    a `MoveList` with small ghost buttons: **Hide** or **Show** for an app
    tab, **Rename** and **Delete** for a user tab. A label in 10.5px Inter
    caps, `--ink-muted`, follows the name: "Hidden" or "Your tab". Under a
    rule below the list is the field **New tab** with the ghost button
    **Add the tab**.
  * **Add entries and Reset** (ORC-475). Add entries is a narrow dialog: a
    12.5px muted count line, then a fieldset for each app tab with a
    checkbox for each tab item; a group has "with its 3 options" in
    `--ink-muted` after its name. Reset and the delete question are alert
    dialogs: an intro line, a list of the parts that go, and a closing
    line.
* **Notes.**
* Moved parts can follow Notes ([Column balance](#column-balance)).

## Spellcasting

One **Spellcasting** section for every spell source: classes, races and
feats together. 5e gives a multiclass caster one shared set of slots, so the
sheet shows one set.

The [Spells panel spec](spells-panel.md) (ORC-270) adds the Spells panel,
which opens from this section. It also gives the full rules for spent
slots, Pact Magic slots, spell names and the cast note. The items below
that name it are a summary.

* **All spells:** a small "All spells" button is at the end of the section
  rule, the label row at the bottom of the section. It opens the Spells
  panel. Each spell name is a button with the
  look of plain text, and opens the panel at that spell. The builder
  preview has neither. In a form that cannot cast, "No casting in this
  form" is at the start of the rule, in semibold `--danger` (ORC-659).

* **The boxes:** a shaded row of large boxes in the style of the AC row:
  spell save DC, spell attack and spellcasting ability. Sources with the
  same DC, attack and ability share one row (ORC-176). When there is more
  than one row, or a row has more than one source, a small label on the row
  gives the source names ("Tiefling · Warlock"). A screen reader reads
  "Tiefling and Warlock". When the sheet is narrower than 840px, the ability
  box label is "Ability" (ORC-669). Its accessible name stays "Spellcasting
  ability".
  The three values are on one line, at the top of their boxes, also when
  a label wraps to two lines (ORC-485).
* **Cantrip-only sources:** a source that is not a class and knows only
  cantrips (for example a High Elf's cantrip) has no boxes and no tags. It
  is one line under the boxes: "Mending (High Elf, INT, DC 14, +6)". When
  the character has no other spells, the section is only that line.
* **The table** has three columns:
  * **Level:** a large ordinal. The word "Cantrips" is smaller. Cantrips are
    the first row.
  * **Slots:** the slot circles on one line, left-aligned. No circles for
    cantrips. When the sheet is narrower than 720px, there is no Slots
    column. The circles are under the ordinal, and the spells get the width.
    A circle with a scribble is a spent slot, and the user can change the circles
    (see Slot circles in Paper patterns). The change saves at once. In the
    builder preview, the circles cannot change. Under the ordinal, each
    circle that changes has a tap area of 40px, two on a line, and the
    tap areas do not overlap (ORC-485).
  * **Prepared spells:** comma-separated, A to Z. A row with slots and no
    spells shows "none prepared" in `--ink-muted` (ORC-485). The word
    comes from the column title: "none known" under "Known spells", and
    "none" under "Spells".
* **Pact Magic slots:** the engine puts Warlock Pact Magic slots in the
  same slot list (a Warlock 10 has two 5th-level slots there). The sheet
  shows them apart. A pact slot is a diamond, not a circle, and a
  diamond with a scribble is a spent slot. The diamonds are in the row of their slot
  level, after the circles of that level. There is no "Pact" row and no
  "Pact" label. A warlock with no other caster class has only diamonds in
  that row. When the sheet is narrower than 720px, the diamonds are under
  the circles, under the ordinal.
* **Spell names:** the name of a spell comes from its record. The name
  that the app makes from the key stays only for a spell with no record.
  A cast note, for example "at will", is in parentheses after the name:
  "Detect Magic (at will)". The note "Domain" does not show.
* **Which spells:** for a class that prepares, only prepared spells
  (always-prepared domain and oath spells included, with no tag). For a
  source that does not prepare (a sorcerer, a bard, a race), all known
  spells, and the column title is "Known spells". Unprepared spellbook
  spells are not on the sheet.
* **More than one source** (ORC-179): the column title is "Spells". Only
  sources with spells in the table count. A cantrip-only race line does not
  count.
  * The **main source** is the source with the most spells in the table.
    Its spells have no mark. On a tie, a class wins over a race or feat.
    Then the higher class level wins, then the class taken first, then A
    to Z.
  * With **2 or 3 sources**, the second source gets † and the third gets ‡.
    The mark is a muted superscript right after the spell name, before the
    comma: "Hellish Rebuke†, Hex". A screen reader reads the source name.
  * The **key** is on the caster row label, after the source name:
    "Tiefling †", or "Tiefling † · Warlock" on a joined row. There is no
    legend line. A source on a joined row keeps its mark.
  * With **4 or more sources**, every source but the main one gets a small
    Inter-caps source tag after each spell name. A source with no caster
    row label also gets a tag, because it has no place for the key. The
    symbols then go to the sources that remain.
  * A tag stays on the line of the last word of its spell name.
  * The list can wrap between spells and inside a long name. The page does
    not scroll sideways.
  * The comma after a spell stays on the line of the spell name. A line
    never starts with a comma. The line breaks after the space (ORC-485).
* The sheet does not show how many spells the character can prepare.

## The stat block

The stat block of a creature prints as lines, as the SRD does (ORC-655).
What it shows, and in which order, is in
[`wild-shape.md` § The stat block](wild-shape.md#the-stat-block).

* **The text** is 16px, and 15px in the tab of a form. Each fact is a
  semibold label and its value on one line. A long value wraps.
* **The groups** are the defenses, the ability scores and the other facts.
  A 1.5px rule in `--ink` is over the first group, between two groups and
  under the last one. A group with no line has no rule.
* **The ability row** has "STR" in semibold over "12 (+1)", centered. The
  scores that the creature has share the width in equal columns. On a
  phone, the numbers are 15px.
* **The entries:** the name of a trait or an action is in semibold italic,
  and its text follows on the same line. "Melee Weapon Attack:" and "Hit:"
  are in italic. The lines are at most 62 characters long.
* **The headings** "Actions", "Reactions" and "Legendary actions" are 22px
  with a 1px rule in `--ink` under them. The traits have no heading.
* **The flavor text** is last, in italic `--ink-muted` under a rule in
  `--rule`.

## Touch marks

On a screen with a mouse, a ring under the pointer shows that a box is a
control. A screen with no hover cannot show it. Under
`@media (hover: none)` only, the sheet adds these marks (ORC-485). With a
mouse, the sheet does not change.

* **Corner mark:** a small triangle in `--ink-muted`, 7px, 4px in from the
  top-right corner. A CSS pseudo-element draws it; it is not an icon. It
  is on each box that opens something or that toggles: the Armor Class
  box, the two parts of the Hit points box, the Hit dice box and the
  Inspiration box.
* A box that only shows a value has no corner mark: Initiative, Speed,
  Proficiency Bonus and Passive Perception. The ability boxes have no
  corner mark either. Their highlight is a view aid, and it changes
  nothing on the character.
* **Empty Temporary:** a muted "+" in the place of the number.
* **Spell names:** a dotted line under each spell name that opens the
  Spells panel.
* **Condition names and Death saves:** the same dotted line under the
  name of each condition token that opens its rules, and under the words
  "Death saves" of the box label (ORC-486).
* **Item names:** the same dotted line under the name of an item in the
  Equipment box and in Features & traits, which opens the Inventory
  (ORC-562).

## Not on the sheet in M8

Player name, XP, alignment, faction, physical details, and personality
traits, ideals, bonds and flaws. The data stays in the record and in
exports. Only the sheet stops showing it. The portrait shows as
[the photo](notebook.md#the-photo) beside the sheet, in the margin
(ORC-650).

# Small screens and motion

Narrower than 720px, each control that takes a tap has a tap area at
least 40px high (ORC-515). The drawing of the control can stay smaller:
the `ui-tap-area` and `ui-tap-links` classes of `@orc-alchemy/ui` give
the area. A part that has a larger area, for example 44px, keeps it.
A smaller tap area that a different section gives, for example 24px or
28px, is for 720px and wider.

The builder, the homebrew forms, My Content, the page of a pack and the
Review interactivity page have these tap areas (ORC-488, ORC-489, ORC-491). On My
Content and the page of a pack, a row of a table is 40px tall, and a link
of the row has the height of the row as its tap area.

The phone layout of the character sheet is ORC-173. These rules apply:

* When the sheet is narrower than 720px, its sections go in four tabs. At
  720px and wider, the sheet is layout F.
* The action row and the sheet header are above the tabs, and scroll
  away. The tab row sticks to the top of the page.
* The tabs, in order:
  1. **Stats:** AC, initiative and speed, hit points, hit dice and death
     saves, Conditions and statuses, then Attacks, then the ability
     column (abilities, inspiration, proficiency bonus, saving throws,
     skills, passive perception).
  2. **Spells:** Spellcasting.
  3. **Features:** Features & traits, with the rules of
     [Phone layout](#phone-layout).
  4. **Gear & notes:** Equipment (with the Gold box), Other proficiencies &
     languages, Defenses, AC by armor and Notes. The tab was "More" before
     ORC-573.
* A tab with nothing in it does not show. A non-caster has no Spells tab.
* The sheet always opens on Stats. The app does not remember the tab, and
  the tab is not in the URL.
* The tabs are flag tabs in a row on a rule, yellow, blue, green and
  orange, and the current tab is taller (`Tabs` in `@orc-alchemy/ui`).
  After a switch with the row stuck, the page scrolls back so the new tab
  starts under the row. There are no swipe gestures.
* The builder has no preview beside the steps. It has the summary card
  and the full sheet panel of the
  [Character builder spec](character-builder.md#the-summary-card).
  Where this document says "the builder preview", read "the full sheet
  panel". The panel has no tabs, and it keeps one long column. Under
  860px the summary card does not show, and under 720px the panel is the
  full width.
* In one column, the AC, initiative and speed boxes share the width, up to
  112px each.
* When the sheet is narrower than 840px, the off-hand damage, the
  two-handed damage and the number of beams are small lines under the
  damage (ORC-669). When it is narrower than 720px, the Damage column has
  8px at its left.
* The sheet does not scroll sideways at any width of the window from
  320px (ORC-669).
* When the sheet is narrower than 720px, the ability column is compact
  (ORC-485). On a phone, this is the Stats tab. The order of its parts
  does not change.
  * The saving throws are in two columns: STR, DEX and CON, then INT, WIS
    and CHA.
  * Inspiration and Proficiency Bonus share one row.
* When the sheet is narrower than 720px, each death save circle has a tap
  area of 40px. The circle stays its size. The Death saves box has the
  width of its content, and Hit dice gets the rest of the row. On a phone
  narrower than 352px, each of the two boxes has its own row (ORC-669).
* These narrow rules (attacks, spell slots, the "Ability" label, the two
  columns of saving throws, and Inspiration and Proficiency Bonus on one
  row) apply in the builder preview too. The preview does not use tabs.
* At 680px and below, the shell rail becomes a top strip with the margin
  rule along its bottom. The tabs stand in a row on the rule, and the
  current tab is taller. Each tab is as wide as its label, and the tabs
  share the remaining width. "Flag tabs on a narrow page" in the shell
  section gives the label size, the short labels and the width from
  which the five tabs fit.
* Under `prefers-reduced-motion: reduce`, the flag tabs do not move on hover.
* Under `prefers-reduced-motion: reduce`, the potion does not swirl (see
  Logo).
* Under `prefers-reduced-motion: reduce`, an added section does not flash
  (`ui-flash`).
* Under `prefers-reduced-motion: reduce`, the toast does not fade or
  move.
* The star of Inspiration lands with a short slap of 0.22s when the player
  turns it on (`ui-slap`, ORC-647), and so does a condition that the player
  adds (ORC-648). Under `prefers-reduced-motion: reduce` they do not move.

Scenarios:

* **Given** a character with four classes, **when** the window is 1100px
  wide, **then** the sheet does not scroll sideways (ORC-669).
* **Given** a character with a versatile weapon and a cantrip with a
  save, **when** the window is 320px wide, **then** no tab of the sheet
  scrolls sideways (ORC-669).
* **When** the sheet is 839px wide, **then** the label of the ability box
  is "Ability" (ORC-669).
* **When** the sheet is 840px wide, **then** the label of the ability box
  is "Spellcasting ability" (ORC-669).

## Phone layout

The look of the Features & traits box in the Features tab, below 720px.
ORC-481 built it.[^orc-481] The
[Features and traits spec](features-and-traits.md#on-a-phone) gives the
behaviour: which rows stick, what scrolls, the footer row and the dialogs.

* The tab row of the box keeps its form: names on a rule, one line, and
  the More menu. When it sticks, it has the fill of the box. The flag
  `Tabs` control holds the height of its row in `--ui-tabs-height`, and
  the tab row of the box reads it as its `top`. `.ui-sticky` reads its
  `top` from `--ui-sticky-top`, and the box sets it to the height of the
  two rows.
* The tabs of the box, the plus, the footer links, the cost buttons, the
  arrows and the grip have a tap area 44px high. The area is out of
  sight, and each control keeps its size. The room of a tab is above its
  name, so the name stays on the rule. The `ui-tap-area` and
  `ui-tap-links` classes of `@orc-alchemy/ui` give the areas.
* A resource group and a group part are CSS containers. When one is
  380px wide or less, the cost button of an open option goes on the line
  below its text, at the right. A closed option stays one line, and so
  does an open option with no text.
* In a use bubble of 380px or less, the cost button is on the line under
  the name, beside the rest type. The unit and the rest type of a pool
  are in two lines beside its number ([Use bubble](#use-bubble)).
* The Organize rows keep their form.

# Build order

This is the order in which the M8 build tickets were filed. Linear holds the
tickets, their blocking relations and their status. When this list and
Linear disagree, Linear wins.

1. Create `@orc-alchemy/ui` (ORC-155).
2. App shell (ORC-156).
3. Home page (ORC-157).
4. Button (ORC-158).
5. Fieldset and Field (ORC-159).
6. Toggle and ToggleGroup (ORC-160).
7. Checkbox and Radio (ORC-161).
8. NumberField (ORC-162).
9. AlertDialog and `confirm()` (ORC-163).
10. Select, Combobox, Menu and Autocomplete (ORC-164).
11. Preferences page (ORC-165).
12. Paper patterns in the package (ORC-166).
13. Sheet layout F, without spells (ORC-167).
14. Sheet Spellcasting section (ORC-168).
15. Stuck notes where the user must act (ORC-169).
16. Palette clean-up (ORC-170).

**Review:** each ticket that changes a page shows Playwright screenshots
of the page in light mode at desktop width. A ticket that changes theme
colors adds dark screenshots, and a ticket that changes the phone layout
adds screenshots at 390 px (ORC-359). CI has no screenshot comparison
tests, because font rendering differs between machines.

# Out of scope for M8

* Recording spent uses, and choosing prepared spells from the sheet. Both
  change the character record, so they are features, not styling. The
  [Spells panel spec](spells-panel.md) now covers prepared spells and
  spent spell slots, and the
  [Sheet interactivity spec](sheet-interactivity.md) covers spent uses.
* A page-by-page layout redesign of the builder, homebrew forms, import and
  export pages. It needs its own prototypes. M8 gives these pages the
  tokens, fonts, controls and notes only.
* The lead-to-gold animation. It needs art and a reduced-motion plan first.
* An icon set. The app uses text labels. A few drawn icons go with a text,
  as [Controls](#controls) says.
* A print stylesheet. The sheet layout comes first, and printing is a
  separate feature.
* Where personality and notes go. Ethan will decide later, perhaps on a
  notes page.
* Making the logo and art. Ethan will provide them.
* The domain name. It is hosting, not theme.
* Demiplane's own pages. Demiplane designs them, with this package.

[^orc-102]: Map: settle the app theme, <https://linear.app/orc-alchemy/issue/ORC-102/map-settle-the-app-theme>
[^theme-notes]: Alchemy Theme Notes, <https://linear.app/orc-alchemy/document/alchemy-theme-notes-ef04deb34a0a>
[^orc-427]: Pack page: a type filter on the items, and one box that turns the shown items on or off, <https://linear.app/orc-alchemy/issue/ORC-427>
[^orc-481]: Features & traits: the phone layout, the end-to-end pass and the docs, <https://linear.app/orc-alchemy/issue/ORC-481>
