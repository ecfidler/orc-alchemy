---
name: Alchemy 5e
description: A D&D 5e character builder and sheet that feels like a paper character sheet.
colors:
  paper: "#fffcf5"
  paper-raised: "#ffffff"
  ink: "#222222"
  ink-muted: "#595959"
  rule: "#e3dece"
  rule-strong: "#8a8578"
  danger: "#c2271d"
  success: "#1f7a3a"
  info: "#1e5fb4"
  warning: "#7f6200"
  caution: "#b85a00"
  note: "#ffe45c"
  note-red: "#ffb3a8"
  note-blue: "#a9ccff"
  note-ink: "#222222"
  margin-rule: "#c2271d"
  flag-yellow: "#ffe45c"
  flag-blue: "#7fb6ff"
  flag-green: "#7ee08f"
  flag-orange: "#ffae5c"
  flag-purple: "#c9a6ff"
  flag-ink: "#222222"
  stain: "#8c5a2b"
  stain-wash: "#a87442"
  desk: "#ece5d8"
  dots: "#b9cfe2"
  paper-dark: "#000000"
  paper-raised-dark: "#0a0a0a"
  ink-dark: "#ffffff"
  ink-muted-dark: "#adadad"
  rule-dark: "#222222"
  rule-strong-dark: "#6b6b6b"
  danger-dark: "#ff5c52"
  success-dark: "#4ed07a"
  info-dark: "#5ea2ff"
  warning-dark: "#ffd93d"
  caution-dark: "#ff9a3d"
  note-red-dark: "#ff9c8f"
  note-blue-dark: "#9cc4ff"
  note-ink-dark: "#000000"
  margin-rule-dark: "#ff5c52"
  stain-dark: "#c8915a"
  stain-wash-dark: "#c8915a"
  desk-dark: "#141414"
  dots-dark: "#24303b"
typography:
  display:
    fontFamily: "Newsreader Variable, Georgia, Times New Roman, serif"
    fontSize: "clamp(52px, 10vw, 84px)"
    fontWeight: 560
    lineHeight: 0.95
    letterSpacing: "-0.02em"
  page-title:
    fontFamily: "Newsreader Variable, Georgia, Times New Roman, serif"
    fontSize: "28px"
    fontWeight: 560
    lineHeight: 1.2
  entry-heading:
    fontFamily: "Newsreader Variable, Georgia, Times New Roman, serif"
    fontSize: "19px"
    fontWeight: 600
    lineHeight: 1.3
  body:
    fontFamily: "Newsreader Variable, Georgia, Times New Roman, serif"
    fontSize: "17px"
    fontWeight: 450
    lineHeight: 1.5
    fontFeature: "lnum, tnum"
  label:
    fontFamily: "Inter Variable, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "10.5px"
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: "0.08em"
  section-label:
    fontFamily: "Inter Variable, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "11.5px"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "0.08em"
  button:
    fontFamily: "Inter Variable, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "13px"
    fontWeight: 600
    lineHeight: 1.4
  note:
    fontFamily: "Inter Variable, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "13.5px"
    fontWeight: 500
rounded:
  none: "0"
  xs: "2px"
  sm: "4px"
  md: "6px"
  lg: "10px"
  bubble: "18px"
  pill: "999px"
components:
  button:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.md}"
    padding: "5px 12px"
  button-hover:
    backgroundColor: "color-mix(in srgb, #222222 6%, #fffcf5)"
  button-solid:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    typography: "{typography.button}"
    rounded: "{rounded.md}"
    padding: "5px 12px"
  button-plain:
    backgroundColor: "transparent"
    rounded: "{rounded.none}"
    padding: "0"
  button-small:
    rounded: "{rounded.sm}"
    padding: "0 5px"
  button-large:
    rounded: "{rounded.md}"
    padding: "10px 18px"
  button-busy:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
  input:
    backgroundColor: "{colors.paper-raised}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.none}"
    padding: "3px 8px"
  file-field:
    backgroundColor: "{colors.paper-raised}"
    rounded: "{rounded.none}"
    padding: "14px 16px"
  file-field-over:
    backgroundColor: "color-mix(in srgb, #1e5fb4 12%, #ffffff)"
  list-row:
    backgroundColor: "transparent"
    padding: "6px 20px"
  list-row-hover:
    backgroundColor: "color-mix(in srgb, #222222 6%, #fffcf5)"
  list-row-current:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
  list-row-tint:
    backgroundColor: "color-mix(in srgb, #222222 6%, #fffcf5)"
    textColor: "{colors.ink}"
  skip-button:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    typography: "{typography.button}"
    rounded: "{rounded.md}"
    padding: "6px 12px"
  stuck-note:
    backgroundColor: "{colors.note}"
    textColor: "{colors.note-ink}"
  alert-note:
    backgroundColor: "{colors.note}"
    textColor: "{colors.note-ink}"
    typography: "{typography.note}"
  use-bubble:
    backgroundColor: "color-mix(in srgb, #1e5fb4 12%, #ffffff)"
    textColor: "{colors.ink}"
    rounded: "{rounded.bubble}"
  use-bubble-die:
    backgroundColor: "{colors.paper-raised}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "0 5px"
  cost-button:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "3px 10px"
  tab-row-tab:
    backgroundColor: "transparent"
    textColor: "{colors.ink-muted}"
    rounded: "{rounded.none}"
    padding: "6px 2px"
  tab-row-tab-open:
    textColor: "{colors.ink}"
  letter-mark:
    backgroundColor: "{colors.paper-raised}"
    textColor: "{colors.ink}"
    rounded: "3px"
    padding: "0 3px"
    height: "17px"
  flag-tab:
    backgroundColor: "{colors.flag-yellow}"
    textColor: "{colors.flag-ink}"
  toast-status:
    backgroundColor: "{colors.note-blue}"
    textColor: "{colors.note-ink}"
    padding: "16px 52px 16px 24px"
  toast-status-error:
    backgroundColor: "{colors.note-red}"
    textColor: "{colors.note-ink}"
---

# Design System: Alchemy 5e

<!--
This file is derived. The authority for the look of Alchemy 5e is
docs/design/theme.md, and the code is packages/ui (theme.css and src/*.css).
When this file and theme.md disagree, theme.md wins. Do not edit this file
by hand: change theme.md and the code, then run `/impeccable document`.
-->

## Overview

**Creative North Star: "Paper"**

The app must feel like a physical character sheet, but it does not copy paper literally. The page is a slightly yellow off-white with a subtle grain. The text is graphite-dark, in a serif face. Boxes have plain borders, with the label under the value, as on a printed sheet. Color is rare and each color has one meaning: a yellow note for something the user must act on, red for a failure, blue for a limited-use feature and for focus. The paper is a page from a notebook: it has dots, and the boxes of the character sheet are cut out and taped on it. The tape has the accent color of the character, and it has no meaning.

The app shell is a binder. A margin rail on the left holds the logo and the navigation, and a red double rule separates it from the page. Each page of the navigation has a flat flag tab that is stuck to the rule. On a wide window the binder lies on a desk: the rail and the page are one block, the shell block, and the window around it has the Desk color.

The Dark theme is not dark paper. It is OLED black and white: a pure black page, white text, and accents that shift to suit black. The notes and the flag tabs stay bright in the Dark theme, with black text.

The authority for each value and rule in this file is `docs/design/theme.md`. When this file and `theme.md` disagree, `theme.md` wins. The homebrew forms are in `docs/design/homebrew-forms.md`, the Spells panel is in `docs/design/spells-panel.md`, the play controls of the sheet are in `docs/design/sheet-interactivity.md`, the character builder is in `docs/design/character-builder.md`, the Compendium and My Content are in `docs/design/compendium.md`, and the Features & traits box of the sheet is in `docs/design/features-and-traits.md`. The rules that each page shares, for example what a removal does and where a text that comes and goes shows, are in `docs/design/page-rules.md`. The Equipment box of the sheet and the Inventory are in `docs/design/inventory.md`. The notebook look is in `docs/design/notebook.md`.

**Key Characteristics:**

- Paper page, ink text, ink borders. No gradients and no decoration that a paper sheet could not have.
- Each color is a role token. The name says what the color does.
- Serif for content, small sans caps for labels.
- A sheet that a user reads in a few seconds at the table, on a laptop or a phone.
- Text labels first. A pixel icon only goes with a text, and each icon has one use.

## Colors

The palette is paper and ink, with marker accents. The frontmatter has the Light values, and the Dark values with a `-dark` suffix. A token with no `-dark` entry has the same value in the two themes.

### Primary

- **Ink** (#222222, Dark #ffffff): body text, values, the border of a button and of an active field, and the fill of a solid button.
- **Paper** (#fffcf5, Dark #000000): the page.

### Secondary

- **Note Yellow** (#ffe45c in the two themes): the fill of a stuck note, a yellow alert note, a note line, and the flash of a part that the user added. It means "you must act".
- **Info Blue** (#1e5fb4, Dark #5ea2ff): the outline of a use bubble and the focus ring. The bubble fill is 12% of this color on Raised Paper (18% in the Dark theme).

### Tertiary

- **Danger Red** (#c2271d, Dark #ff5c52): errors and "failed". The margin rule of the shell has the same values. On the sheet, the caption under the speed and the caption under the hit points are small Danger Red caps. They give the cause of a penalty. A text field with a problem has a 2px Danger Red border: 5.69 : 1, and 6.90 : 1 in the Dark theme. On the sheet, the disadvantage mark "DIS" is Danger Red caps, and the sixth exhaustion circle is Danger Red, because level 6 is death.
- **Success Green** (#1f7a3a, Dark #4ed07a): "Saved", death-save successes, and the "Done" mark of a selection that the user completes in a popup.
- **Warning Yellow** (#7f6200, Dark #ffd93d): warning text that needs no action.
- **Caution Orange** (#b85a00, Dark #ff9a3d): a bad mark that is not an error, for example death-save failures.
- **Red Note** (#ffb3a8, Dark #ff9c8f) and **Blue Note** (#a9ccff, Dark #9cc4ff): the fills of the "failed" and information alert notes.
- **Flag Yellow** (#ffe45c), **Flag Purple** (#c9a6ff), **Flag Blue** (#7fb6ff), **Flag Green** (#7ee08f), **Flag Orange** (#ffae5c): the tabs for Characters, Compendium, Import, My Content and Preferences, in that order. They are the same in the two themes.
- **Stain** (#8c5a2b, Dark #c8915a) and **Stain Wash** (#a87442, Dark #c8915a): the mug stain on Home.

### Neutral

- **Raised Paper** (#ffffff, Dark #0a0a0a): stat boxes and boxed fields.
- **Muted Ink** (#595959, Dark #adadad): labels, secondary text, the max of a current / max pair, and the placeholder of a text field (6.84 : 1, and 9.36 : 1 in the Dark theme).
- **Rule** (#e3dece, Dark #222222): hairlines. Decoration only.
- **Desk** (#ece5d8, Dark #141414): the window outside the shell block on a wide screen. In the Dark theme the paper is black, so the desk is a little lighter than the paper, not darker.
- **Dots** (#b9cfe2, Dark #24303b): the dots of the page. Decoration only.
- **Strong Rule** (#8a8578, Dark #6b6b6b): box borders, section rules and the border of a disabled field.
- **Panel**: 6% Ink on Paper (`color-mix`). The shaded panel that groups related boxes, and the hover fill of a button.
- **Note Ink** (#222222, Dark #000000) and **Flag Ink** (#222222, Dark #000000): text on a note and on a flag tab.
- **Muted Note Ink**: 72% Note Ink on Note Yellow (`color-mix`, `--note-ink-muted`). Muted text on a note. Its contrast on Note Yellow is 5.60 : 1, and 8.19 : 1 in the Dark theme.

### Accent Colors

A character has one of 13 accent colors, from its first class or from a choice of the player: Orange, Yellow, Brown, Olive, Green, Teal, Light blue, Blue, Violet, Purple, Pink, Mauve and Gray. They are not tokens. Each one has four values, for a sticker, the tape, the pattern on the tape and the outline of a sticker, in `ACCENT_COLORS` of `@orc-alchemy/ui`. The values are the same in the two themes. No accent color is red. The tape, the sticker, the highlighter and the scribble of a spent circle have the accent color.

### Named Rules

**The Role Token Rule.** Use only the role tokens of `packages/ui/theme.css`. The default Tailwind colors are removed from the app. Do not write a raw hex value in a component.

**The Red Means Failed Rule.** Red is never a tab color and never decoration.

**The Contrast Rule.** Text has a contrast of 4.5 : 1 or more on its background. Field borders and marks have 3 : 1 or more. The two themes obey this rule (WCAG 2.2 AA). A unit test in `packages/ui` computes each pair. When you add a text token, add its pair to the test.

**The Underlined Link Rule.** A link is Ink with an underline. It is not blue.

## Typography

**Display Font:** Newsreader Variable (with Georgia, Times New Roman, serif)
**Body Font:** Newsreader Variable (with Georgia, Times New Roman, serif)
**Label Font:** Inter Variable (with system-ui, -apple-system, Segoe UI, sans-serif)

**Character:** A book serif with an optical-size axis carries the content, as print does on a paper sheet. Small sans caps name the boxes and stay out of the way.

### Hierarchy

- **Display** (560, `clamp(52px, 10vw, 84px)`, line height 0.95, -0.02em): the "Alchemy 5E" wordmark on Home only.
- **Page title** (560, 28px, line height 1.2): the `h1` of a Compendium page: the name of an entry, the name of a list, and "Compendium" on the first page. My Content, the page of a pack, Import, the guide to moving from Dungeon Master's Vault, Characters, the homebrew forms, Preferences, the Not found page and the Review interactivity page have it too. It is the largest text of the page, so the name of the page is clear after each jump. The other pages keep their titles for now.
- **Entry heading** (600, 19px, line height 1.3): the name of a feature or a trait in a Compendium entry. It is larger than the 17px body text, so each feature is easy to find in a long entry. It is smaller than the 20px section title of its part. A heading inside an SRD text stays at the body size, semibold.
- **Body** (450, 17px, line height 1.5): body text, headings and values. Numbers are tabular lining digits. Large values on the sheet use the same face at a larger size.
- **Label** (Inter 400, 10.5px, 0.08em, uppercase, Muted Ink): the label of a box or a field. The label above a field has weight 500. The six ability labels on the sheet are 13px. 10.5px is the one small size: a tag or a caption has the same size, for example the ability tag after a skill and the tags "worn" and "not proficient" on the sheet.
- **Section label** (Inter 600, 11.5px, 0.08em, uppercase): a section title on a rule.
- **Button** (Inter 600, 13px, line height 1.4; 14px in a large button): button text.
- **Note** (Inter 500, 13.5px): alert notes. A note line is Inter 13.5px at the normal weight. Flag tab labels are Inter 600, 13.5px, uppercase. On a narrow page they are 11px to 12px (see Navigation).

The theme spec sets these sizes only. Each component sets the other sizes that it needs, for example the large value of a stat box (32px). Thus the detector rule `design-system-font-size` is off for the project (`.impeccable/config.json`).

### Named Rules

**The Self-Hosted Fonts Rule.** The fonts come from `@fontsource-variable/newsreader` and `@fontsource-variable/inter`. The app makes no font request to a third party.

**The Two Faces Rule.** Newsreader is for content and Inter is for labels and controls. Do not add a third face.

**The One Small Size Rule.** 10.5px is the smallest text of the app. A label, a tag or a caption is never smaller.

## Layout

- **Shell:** a 200px left rail holds the logo and the flag tabs. A double margin rule (1.5px, then 1px at 45%) separates the rail from the page. At 680px and less, the rail is a strip at the top, with the rule along its bottom and the tabs in a row on the rule. Each tab is as wide as its label, and the tabs share the remaining width. The row goes 8px into the page margin on each side, so the five labels fit from 360px. Below that width the row of tabs scrolls sideways in its place, and the page does not. Navigation gives the label sizes and the short labels. A beta build with a feedback form shows a "Send feedback" link after the logo: Inter 12px, weight 600, `--ink-muted`, with an underline. It opens the form in a new tab. In the rail it sits under the logo. In the strip it sits at the right end of the logo row. A build without a form has no link. The first Tab stop of each page is the Skip button (see Navigation).
- **The shell block and the desk:** the rail and the page column are one block, the shell block. The page column is 1200px wide at most, so the shell block is 1444px wide at most (the 200px rail, then 28px and 16px of page margin). On a wider window the shell block is centred, and the window around it is the desk, in the Desk color. The paper and its grain show only in the shell block. At 1444px and narrower the shell block fills the window, and no desk shows.
- **Dots:** the page column has dots of the Dots color, 1.1px in radius on a grid of 20px. The rail has none. On the page a ghost button has the Paper fill, so no dot shows behind its text. The user can turn the dots off in Preferences.
- **Page widths:** each page names one width for its page block. The page block holds the alert notes and the page.
  - **Text, 720px:** forms, settings and pages of prose. Home, Import, the guide to moving from Dungeon Master's Vault, Preferences, the homebrew forms, Review interactivity, the first page of the Compendium, a Compendium entry, and Not found.
  - **Standard, 960px:** lists and the sheet. Characters, My Content, the page of a pack, the sheet, the 2024 rules preview, and a Compendium list other than spells.
  - **Full, the whole column:** wide tables and the builder. The builder, the Compendium spells list, and the gallery.
  - A page that is narrower than the column sits at the left of the column, next to the margin rule. Thus each page starts at the same left edge, and the title and the Back button do not move between pages.
  - A header row is as wide as the page block under it. An action at its end, for example a search box or the sheet buttons, ends where the content ends, not at the edge of the window.
  - A part can be narrower than its page block, for example a paragraph at about 36rem. A part is never wider than the page block.
  - At 680px and less the page block has the full width of the page.
  - A new page names its width in the handle of its route (`page("text")` in `routes.tsx`), and the `Shell` takes it as its `width` prop.
- **The title of the browser tab:** the page, then the app: the page title, a space, a hyphen-minus, a space, then "Alchemy 5e", for example "Characters - Alchemy 5e". Home has "Alchemy 5e" only, as `index.html` does. The page title is the h1, so the tab gives a page no second name. A page of one thing names it: the sheet and the builder have the name of the character ("Mira Vale - Alchemy 5e", or "Unnamed character" as in the Characters list), a Compendium entry has the name of the entry ("Fireball - Alchemy 5e"), and a pack page has the name of the pack. A homebrew form has its h1 ("Edit spell: Fireball - Alchemy 5e"). A Not found page has the heading of its frame ("Page not found - Alchemy 5e"). While a page loads its data and has no name yet, the tab has the title of its route, or "Alchemy 5e": the title of the page before never stays at a new address (a new path, a new search, Back or Forward). A page with a fixed h1 names its title in the handle of its route (`page("text", "Import")` in `routes.tsx`); a page with a title from its data calls `usePageTitle(text)` (`packages/app/src/components/page-title.ts`) only with the text for the current address. The shell alone sets the tab title: the text that a page gives for the current address, else the title of the route. When a page and a page in it both give a text, the inner page wins. A new page names its title.
- **Character sheet:** a standard-width page, at the left of the page column. Two columns at about 1 : 2, with a maximum width of 960px. The left column is 320px wide or more. Under 720px, the sections go in four tabs (Stats, Spells, Features, Gear & notes) and the tab row sticks to the top. On a wide sheet the Features & traits box is at most the height of the window and at least 400px: its tab row stays at the top and its footer at the bottom, and only the list between them scrolls. On a phone the box has no maximum height and the page scrolls: the tab row of the box sticks below the flag tabs, and the footer controls are a row below it (see Features & traits box). The action row above the sheet has the save status, Save, a Rest button with the moon icon, a ghost Level up with the `up` icon, a ghost Edit and a ghost Export. The row has no solid button. Rest opens a menu with Short rest, Long rest and Dawn. Narrower than 720px, these buttons show their labels only, and each button is 40px tall. At 390px the row takes two lines, because Level up does not fit beside the other buttons. The same row of the builder stays on one line. Under 720px the ability column is compact: the saving throws are in two columns, and Inspiration and Proficiency Bonus share one row.
- **Column balance of the sheet:** the two columns end near the same height. When the right column is shorter, the last parts of the left column move under it. The last part moves first: AC by armor, then Defenses, then Other proficiencies & languages. The moved parts go after Notes and keep their order. The Equipment list has one column or two columns, and the sheet uses the layout that brings the column bottoms closer. The sheet decides when it opens, when the fonts are ready, and when the width of the columns or the level changes. A play change does not decide again, so no part jumps between the columns while the user plays. Under 720px no part moves, and Equipment is one column.
- **Character builder:** the action row, the step rail across the top, then two columns: the open step at the left and the summary card, 250px wide, at the right, 28px apart. The card sticks to the top when the step scrolls, and the button "Open the full sheet" under it opens the sheet in a side panel. Under 860px the card does not show, and a Sheet button between Back and Next opens the panel: beside the shell rail and the card, the step would be narrower than 338px, and its controls need 323px. A part of a step sets its own columns from its own width, not from the page: six ability boxes in a row from 728px and three from 323px, six class cards in a row from 560px and three below, and the list with a detail panel side by side from 560px. Done of the action row is a ghost button, so each step has one solid button: Next, or "Go to the sheet" on the last step.
- **Character builder on a phone:** below 720px, Back, Sheet and Next are a bar fixed at the foot of the window, on the Paper fill with a rule above it. Its buttons are 40px tall in one row, so the bar is always 57px tall, and it keeps out of the safe areas of the phone. A place of the height of the bar keeps the last part of the step above it. A summary line of 36px stays at the top of the window, under the step rail: the class line, "HP", "AC" and the speed, with "·" between them. The line also shows from 720px to 859px, where Back and Next are at the end of the step.
- **The bar of a form:** Save, Cancel and the problem line of a homebrew form are in a bar that stays at the foot of the window, at each width. The bar has the Paper fill and a Strong Rule line above it. At the end of the form it is in the flow, so it hides nothing. A control that gets the focus scrolls clear of the bar. The Review interactivity page has the same bar, with the count of the checked rows beside Save.
- **Characters:** a standard-width page: the page title, one row of actions that wraps 16px under it, the note of "Export all characters and homebrew" on a line of its own, then the list, 24px under the note, with a 1.5px Strong Rule line above the first row.
- **Preferences:** a text-width page. Each section has its title on a rule. The first section is 24px under the page title, and a later section is 32px under the section before it. A control has its label above it, in Label type. The section Appearance has the Theme select, then the checkboxes "Show dotted background" and "Show tape accents on the character sheet", both on by default. My Content has the same section titles.
- **Not found:** the Back button, then the heading as a page title, 20px under the button, then the text, 12px under the title and 36rem wide at most. The button and the title are where a Compendium entry and a Compendium list have them. A page for a thing that is not there, for example a character or a pack, has the width of the page that the address asked for. The form of a homebrew item that is not there uses the same frame, with no text: the heading is "There is no {type} {key}", or "There is no {type} {key} in the pack {pack}" for an item of a pack, and a type that has no form gives "There is no form for this content type". The button is "Back to My Content".
- **Page failed to load:** the page title "Page failed to load", then the ghost button "Reload this page", 12px under the title. The rail and the tabs stay. The page shows only when a page fails and the app cannot reload the tab for a newer build.
- **Home:** one column: the title row, the tagline, the buttons, three facts, the beta note, then Recent characters.
- **Compendium first page:** a text-width page. The heading row has the page title at the left and the search box at the right, and the box ends where the cards end. Below it is one column of cards. At 390px the search box is below the heading, at the full width.
- **Compendium entry:** a text-width page: one column, 44rem wide. The headings, the facts and the tables have this measure, and a wider table scrolls sideways in its box. The paragraphs and the lists are at most 36rem wide, about 70 characters to a line in Newsreader 17px. (68ch is too wide: the "0" of Newsreader is wide, and 68ch gives 84 characters.) The spells list is a full-width page, so its table has the width of the page column, 1200px at most.
- **Side panel:** the full height of the window at its right side, up to 440px wide. Under 720px it is the full width. A side panel and a dialog open over the window, not over the shell block, so a side panel stays at the right edge of the window.
- **Dialogs:** a Dialog is 720px wide at most. A narrow Dialog (`size="narrow"`, for a short form or list such as the rest dialogs) is 520px wide at most. A wide Dialog (`size="wide"`, for the Spells panel) is 1100px wide at most. With `fill`, a wide Dialog is the height of the window less its 16px margins, and the owner lays out its body, for example as two panes that scroll apart. A Dialog of the normal size can have a step rail, in a row between the title and the body that does not scroll with the body. It can also have a fixed height, 640px or the height of the window less its 16px margins, so that it keeps one size when its body changes. The Level up popup has both. At 600px and less, a Dialog and a ListModal fill the screen.
- **Density:** the sheet is dense, as a paper sheet is. Boxes are sized to their content. Forms are one column of labelled fields, with the label above the control.
- **Tap areas:** narrower than 720px, each control that takes a tap has a tap area at least 40px high. The drawing of the control can stay smaller: the `ui-tap-area` and `ui-tap-links` classes of `@orc-alchemy/ui` give the area. A part that has a larger area, for example 44px, keeps it. A smaller tap area, for example 24px or 28px, is for 720px and wider. The builder, the homebrew forms, My Content, the page of a pack and the Review interactivity page have these areas. On My Content and the page of a pack, a row of a table is 40px tall.
- The page never scrolls sideways. Long values truncate with an ellipsis or wrap.

### Named Rules

**The No Layout Shift Rule.** A change to the play state does not move the other parts of the sheet or change the size of a dialog. A box keeps the space for a mark, a caption or a tag before it shows. A control that cannot be used stays in its place, disabled. The Conditions and statuses box is the one exception: it can get one more line of tokens. The full rules are in `docs/design/sheet-interactivity.md`, "No layout shift". The builder obeys the same rule: a pick does not move a heading, a mark, a list or the lines of the summary card, and a text that comes and goes shows in the status toast. The full rules are in `docs/design/character-builder.md`, "No layout shift".

## Elevation & Depth

The system is flat. Depth comes from borders, from Raised Paper on Paper, and from the shaded Panel. Only things that are on top of the page cast a shadow: the cut-out boxes of the sheet, the notes, the current flag tab, a modal, the side panel, a small popup or the menu of a split button, and the toast. The backdrop of a Dialog and of a ListModal is a 40% Ink wash. The paper itself has one soft edge: the edge of the shell block, where it lies on the desk.

### Shadow Vocabulary

- **Lift** (`--lift`: `0 1px 1px rgba(60, 45, 0, 0.1), 0 5px 10px -7px rgba(60, 45, 0, 0.4)`, and `0 0 0 1px #2e2e2e` in the Dark theme): a cut-out box of the character sheet.
- **Tab shadow** (`0 3px 6px -4px var(--note-shadow)`): the current flag tab.
- **Note shadow** (`0 4px 8px -5px var(--note-shadow)`, and `0 2px 3px -1px var(--note-shadow)` for an inline note): alert notes and inline notes. `--note-shadow` is `rgba(60, 45, 0, 0.2)`, and `rgba(255, 255, 255, 0.1)` in the Dark theme.
- **Modal shadow** (`0 22px 50px -18px var(--note-shadow)`): the Dialog and the ListModal. The side panel has an offset shadow in the same `--note-shadow` color.
- **Desk edge** (`0 0 0 1px color-mix(in srgb, var(--rule-strong) 35%, transparent), 0 0 28px -6px var(--note-shadow)`): a hairline and a soft shadow at the edge of the shell block, on a window wider than 1444px. The desk is a third layer of the same `box-shadow`, `0 0 0 100vmax var(--desk)`, so it makes no scroll.
- **Stuck note:** a `drop-shadow` filter, because the folded corner is a `clip-path`. The notes of the toast have a larger one: a 6px offset and a 6px blur.

### Named Rules

**The Stuck Things Rule.** A box, a button and a field have no shadow. A shadow means that the thing is on top of the paper. The boxes of the character sheet are cut out and laid on the page, so they have the Lift shadow.

## Shapes

Borders do the work. A framed box has a 1.5px Strong Rule border and a 6px radius. On the character sheet it is a cut-out box with a 2px radius (see Boxes). Fields and tokens are square (radius 0), with a 1px Ink border. A page marker has no border, but for the two that follow: the 2px ink border of a condition that takes the character out of the fight, and the 2px dashed border of the Unconscious that the app adds. Buttons have a 6px radius, and small buttons and the X button have 4px. A checkbox has 2px. The mixed mark of a checkbox is a bar, 8px wide and 2px high. A file field has a 1.5px dashed Strong Rule line. A text field with a problem has a 2px Danger Red border. The current row of a list with the tint look has a 3px Ink bar at its left. On a touch screen, a box that opens something has a corner mark: a 7px Muted Ink triangle, 4px in from its top-right corner. Slot circles and radio marks are circles. A Pact Magic slot is a diamond: a square turned 45 degrees. The use bubble has an 18px radius. Proficiency marks are filled squares. A note has a folded bottom-right corner. A stuck note has a tilt of about 2 degrees, and an alert note has no tilt. A flag tab is a flat flag shape.

## Components

The components are in `@orc-alchemy/ui` (`packages/ui`). The app imports controls only from that package. The package has no game words. The gallery page at `/dev/ui` shows each component of the package in its states, with sample data. Preferences has the link to it, and the tab row has none.

### Buttons

- **Shape:** 6px radius, 1.5px Ink border, padding 5px 12px.
- **Ghost (default):** a transparent fill and Ink text. Hover fills with Panel.
- **Solid:** an Ink fill and Paper text. A pressed Toggle and a current ghost button have the same look. Button weight says when a button is solid.
- **Link:** the text of its line, with an underline.
- **Plain:** the look of the text around it: its font and color, no box. Hover underlines the text. Use it for a name in a list that opens more, for example a spell name on the sheet.
- **Bare:** no look of its own and no size. Its owner draws it all, for example a part of a box that opens a popup. A bare Toggle and a bare Menu trigger are the same.
- **Split button:** a Button and an arrow part that touch, in a group. The main part does the usual action and can show a pixel icon. The arrow part has a down mark and a 1px line of the paper color on its left, and it opens a menu. The two parts disable apart. With no items it is a plain Button. The Cast control of the Spells panel uses it.
- **Disabled:** Muted Ink text and a Strong Rule border.
- **Reason button:** a button that is disabled with a reason (`ReasonButton`). It keeps its place in the Tab order, and the reason shows in a tooltip: an Ink box with Paper text, Inter 13px, at most 260px wide, under the button and on top of the page. The tooltip shows under a mouse, on keyboard focus and after a tap, and Escape hides it. The Level up button uses it at level 20 and with no class. Another control can have the same tooltip (`useTooltip`), for example the normal value of a number with the form mark.
- **Wide:** the full width of its column, with the text on the left. The AddButton is a wide button with the plus icon before the text and the count of options on the right: "15 options".
- **Icon:** `icon` puts one pixel icon before the text, 16px, in the color of the text. The Icons section gives the use of each icon.
- **X button:** a 30px square with an X of two lines and no text. On the toast it is the `x` pixel icon. Hover makes it Danger Red with a border. A wide Dialog with no footer closes with an X in its header. Under 720px the X of each Dialog is 44px. The small X of a token is 24px, and the X of a page marker fills its 30px end. That X stays in Flag Ink with no border, and a hover darkens the end behind it.
- **Busy:** a Button, a Toggle or an X button whose action is on its way (`aria-busy`) has the pressed look at once. A Button or a Toggle is solid and 1px lower, as a key that is held down. An X button is Danger Red with a border and 1px lower. The cursor is `progress`, and the move changes no other part of the page. The look stays until the app shows the result. A pick in the builder must show in less than 100 ms on a desktop, and the busy look covers a slow device.

### Button weight

A button is a ghost button unless one of these rules makes it solid. A critique or a decision round applies the rules and does not ask the question again. The full rules are in `docs/design/theme.md`, "Button weight".

- **A view** is a page, a dialog or a popup. A part with its own action row is also a view, for example the detail panel of a list or the Organize mode of a box. A view has one solid button at most.
- **The solid button** is the action that completes what the view is for: New character on Home, Next in a step of the builder, Save in a form, "Choose {name}" in a detail panel, Cast in the spell view, Finish in a rest dialog, Damage in the Hit points popup. A mode or a dialog that saves each change at once has Done as its solid button: the Organize mode and the Edit tabs dialog of Features & traits.
- **No solid button:** a page that the user reads or plays from has none: the character sheet, a list, an entry of the Compendium. A part of such a page can be a view with a solid button of its own.
- **Always ghost:** a button that only goes to a different page (Back, Edit, and Done of the builder), Cancel, and Close or the X of a view that the user only reads. When two or more actions of a view are equal, each of them is a ghost button, as Rest, Level up, Edit and Export in the action row of the sheet.
- **The safe button:** a button that deletes something or drops the work of the user is never solid. In a question that deletes or drops something, the safe button is the solid one and has the focus: Cancel, or Stay in the leave question of a form. The action is a ghost button: Delete, Reset, Replace, Remove, Leave. The leave question of a form has this look. The other questions of the app still have a solid action, and ORC-516 changes them.
- The `link`, `plain` and `bare` variants are for a control in a line of text or in a row of a table. These rules do not apply to them.

### Chips

- **Token:** one pick on a form, as a small box with its name and an X. Its label has one of three modes: a plain text, a button that opens a list for a new value, or a button that opens a small popup under the token. The popup can also open when a mouse is over the token, with no focus move. A token can have a short muted note after its name. It can have a dashed border, for a token that the app adds by itself. Slot circles that change in a token are 15px, with a 24px tap area.
- **Chips:** number chips with an X, and a dashed "+ Add" button.
- **Page marker** (`marker` of a Token): a token in Conditions and statuses, as a flag tab. It is 30px high, with a body of 55% of its color on white and an end in the full color. The end is 30px wide and holds the X, or it is 12px wide with no X. In place of the X, the end can hold a button with a text, for example "Turn back" of the form of the character: 12.5px in Flag Ink, underlined and not in caps, with 10px at each side. The label is Inter caps, 12px, weight 600, in Flag Ink. A condition that takes the character out of the fight has a 2px ink border, and in the Dark theme also a 2px rim in the color of the marker. The Unconscious marker that the app adds has a dashed border and a note. Each condition, Exhaustion and the concentration mark has its own color, the same in the two themes. These colors are `--condition-…` in the CSS of the app, not tokens of the package. Under 720px the name and the X have a tap area 40px high, and a marker with a note is set tighter. A condition that the player adds lands with a slap.
- **Source tag:** a small box that only says where a value comes from, for example "+2 Race" in an ability box of the builder: Inter 11.5px Ink text on Raised Paper, with a 1px Strong Rule border. It has no X and no action. The lighter border keeps it apart from a Token, which is a pick.
- **Picker:** the picks of a selection as tokens, with an add button that opens a ListModal. The token line can keep the height of a number of lines (28px each, 6px apart) before the first pick, so a pick does not move what comes after the token line. With `addFirst`, the add button is above the token line, right under the heading, and the kept space is below it. The builder uses this order. A picker at its maximum is blocked: the add button is disabled but keeps the focus, and it shows the reason in place of the count, for example "Remove a choice first.", also as its description and tooltip. Each option in its list that is not picked is locked with the same reason. The pick that gives a picker its maximum closes the list, and the focus goes back to the add button. While a pick from the list is on its way, its row and the add button have the busy look.

### Cards / Containers

- **Framed box:** a value in a box with its label under it, in Label type. A small control can be at the end of the label row, on its rule, for example a button that opens more.
- **Cut-out box:** the look of each box on the character sheet and on the read-only sheet of the builder: a border of 42% Strong Rule on Paper and the Lift shadow. A framed box, a small box, the details box and the Gold box have a 2px radius, and the shaded panel has 3px. The other boxes keep their shape. A box that is a button keeps its Ink ring. The class `ui-cut-out` on a part gives its boxes this look, and `ui-cut-box` gives it to a box that the app draws itself.
- **Washi tape** (`Tape`): a strip of pixel art, 96px wide and 20px high, turned by up to 2 degrees over the top edge of a box, with torn ends. It has one of 13 patterns and one of the accent colors. A framed box with a strip has 15px of space above its content, so the strip covers no word. It takes no clicks, and a screen reader does not see it. On the sheet, Attacks, Spellcasting, Features & traits, Equipment and the details box have one. The user can turn the tape of the sheet off in Preferences. With `side`, a strip goes down the left edge of a row of the Characters page, 20px wide, with straight ends. Preferences does not change it.
- **Sticker** (`Sticker`): a pixel icon that is cut out around its shape, with a dark outline, then a white edge, then a soft shadow. The shape has the sticker color of an accent color, with a lighter edge above it and a darker shadow below it. It is 24px, 48px or 72px, so its pixels stay sharp. A screen reader does not see it. The sticker of the character is at the right end of its name box, 48px and turned by 7 degrees. The Star in yellow, 48px, marks Inspiration, and goes over the edges of its part of the box. When the player turns Inspiration on, the star lands with a slap of 0.22s, but not under `prefers-reduced-motion: reduce`.
- **Photo** (`Photo`): an instant photo of the character, 128px wide and turned by 3 degrees, white with dark ink in the two themes. The image is 112 by 104px and cut to fit, and the first word of the name is under it in Newsreader 17px. A strip of washi tape, 60px wide, is over its top edge. It shows only after its image loads, and a screen reader does not see it. It is in the rail of the sheet page, under the page tabs. Its small size, 66px wide with no name and no tape, is in the rows of the Characters page.
- **Highlighter** (`ui-highlighter`): a stroke with soft ends behind a text on Raised Paper, 72% of the tape color (38% in the Dark theme). The text keeps Ink, and muted text on it is 80% Ink mixed with the tape color. It takes no space, so nothing moves. On the sheet it marks the saving throw and the skills of the ability that is hovered or selected, behind the text only.
- **Stat box:** a large value with a hanging oval for a second value, on Raised Paper.
- **Box button:** a small box or a stat box can be one toggle button. The box keeps its look and its size. Hover and the keyboard focus give it an inset 2px Ink ring. A pressed stat box has the ring and an Ink label. On the sheet, each ability box is a toggle that puts the highlighter on the saving throw and the skills of its ability, and the Inspiration box is a toggle that shows the sticker of The Star. A part of a box can also be a bare button: each part of the Hit points box and the Hit dice box open a small popup, and the Armor Class box opens the menu "Armor class shows".
- **Current / max:** the pair can keep the width of its largest value, so that it does not move when the value changes.
- **Shaded panel:** a Panel area that groups related boxes.
- **Shadow Strategy:** none. See Elevation & Depth.

### Inputs / Fields

- **Style:** each TextInput, TextArea, Select, Combobox and NumberField is boxed: a 1px Ink border on Raised Paper, radius 0, padding 3px 8px. The label is above the control, in Label type. The placeholder text is Muted Ink.
- **Focus:** a 2px Info Blue outline with a 2px offset on `:focus-visible`. On a note, the outline is Note Ink. On a flag tab, it is Ink.
- **Error / Disabled:** error text is Danger Red. A text field with a problem (`aria-invalid` or `data-invalid`) has a 2px Danger Red border, so the box shows the problem and not only the text under it. A Field can keep one line of space under its control for the error (`reserveError`), so the error moves nothing. A disabled field has a Strong Rule border. A disabled NumberField also has Muted Ink text.
- **Section headings:** `SectionHeadings` makes the title of each section Fieldset in it a heading of the level that it gives. The look does not change. A fieldset in a section is a part of it, and its legend is not a heading.
- **Autocomplete that opens on a click** (`openOnClick`): a click on the field opens the list. The list shows each suggestion while the text is empty or is one of the suggestions, and typed text filters it. The pack field of a homebrew form uses it.
- **Checkbox out of the Tab order:** a Checkbox can take `tabIndex={-1}` when a key on another control changes it, for example Space on a row of a list that is one Tab stop. A mouse and a screen reader still reach it.
- **Mixed checkbox:** a Checkbox can stand for a group (`mixed`). When the group is partly checked, the box has `aria-checked="mixed"` and the mixed mark. A click then checks the box. The On heading of the items table on the page of a pack uses it.
- **Busy checkbox:** a Checkbox whose change is on its way (`busy`, `aria-busy`) has a solid Muted Ink fill and no mark, as the pressed look of a busy button. It moves nothing. The spell boxes of the "Add spells" popup use it.
- **Picture select** (`PictureSelect`): a select whose options are pictures, for example the tape pattern in the Description step of the builder. It has the look of a Select and is 40px high, with the picture and the name of the pick. It opens a small popup with one radio group. The default option is on a row of its own, with its name beside its picture. The other options are in an even grid under it, 40px high or more, in groups that can have a heading. An option has the Panel fill under a mouse, and a 2px Ink ring inside it while it is picked. Its name shows in the tooltip of the Reason button, above it, under a mouse and on keyboard focus. The arrow keys move the focus and pick nothing. A list higher than 420px scrolls in the popup.
- **File field:** a FileField takes one file. It is a box on Raised Paper with a 1.5px dashed Strong Rule line and 14px 16px padding. In the box are a ghost button with the `import` icon, the text "or drop the file here" in Muted Ink Inter 13px, and an optional hint in Muted Ink text under them. The button opens the file dialog. It is a label around a native file input that only a screen reader sees, so the input has the focus, the keys and the name, and the label shows the focus ring. When a file is over the box, the line is solid Info Blue and the fill is the Bubble fill. While the owner reads the file, the button has the busy look and the box says "Reading {file name}…". On a touch screen the drop text does not show. The Import page uses it.

### Navigation

- **Flag tabs:** Inter 600, 13.5px, uppercase, in Flag Ink. A tab has a pale body (55% of its color on white) and a solid end at the rule. The current tab sticks out further, is solid and has a small shadow. Hover moves a tab out a little, but not under `prefers-reduced-motion: reduce`.
- **Flag tabs on a narrow page:** at 680px and less the tabs stand in one row on the rule. A label is 12px at 375px and wider, and it gets smaller with the page: 11.5px at 360px and 11px at 344px. A label does not wrap. Two tabs have a short label there: "Content" for My Content and "Prefs" for Preferences. The name of the link is the label that shows (WCAG 2.5.3, Label in Name).
- **Home** has no tab. The logo in the rail links to it.
- **A place under the tabs** (`ShellMargin`): a page can put a part in the rail, under the page tabs, as the sheet does with the photo. At 680px and less it does not show.
- **Skip button:** the first Tab stop of each page is the button "Skip to the page". It shows only while it has the focus, at the top-left corner of the window: Paper text on an Ink fill, in Button type, with a 6px radius and the Info Blue focus ring. It puts the focus on the page block, past the logo and the tabs. It is a button and not a link, so the address does not change. A step of the builder has a skip button too, "Skip to Next", after its title. It has the same look, under the start of the title row and out of the flow, so nothing moves when it shows.
- **Step rail:** the steps of the builder, as one row of buttons on a rule, in a `<nav>` named "Steps" with a list. A button shows the step number in 11px, then the name, in Inter 500, 13.5px, Muted Ink, at least 40px high. The current step has Ink text, a 3px Ink underline on the rule and `aria-current="step"`. The weight does not change, so the row does not move. A step with picks left shows the count as a yellow inline note after its name, and a step with picks to remove a red "Remove 1". The name of the button has the mark in words: "Class, choose 2". A step with nothing to pick is faded, and it still opens. Its text is Muted Ink mixed 86 percent with Paper, so it keeps 4.5 : 1, and under the pointer it is the full Muted Ink on the Panel fill. Each step keeps the place of its mark, the width of a one-digit count, also with no mark, so a new mark moves no other step. The row does not wrap: it scrolls sideways, and the current step scrolls into view.
- **Tab row:** the tabs inside a box, for example the Features & traits box: the names in Inter 600, 11px small caps, Muted Ink, on a 1px Strong Rule. The open tab is Ink, with a 2px Ink line under its name that covers the rule. With `line="tape"` it has a strip of tape in place of the line, 10px high, as on the Features & traits box. The row is one line and does not wrap. The tabs that do not fit go in a **More** menu at the end of the row, as radio items, and when the open tab is in the menu the More button shows its name. The text of a name is cut at 128px with three dots, and its title is the full name. A tab with `full`, as the tab of a form, keeps its whole name, at most the width of the row. Under 720px a tab and the control at the end of the row (a bare button, for example the plus) are 44px high for a finger; the room is above the name, so the name stays on the rule.
- **Left mark:** the mark at the right of a selection heading, in one box 22px high and 92px wide or more: "Choose 2" as a yellow inline note, "Remove 1" as a red one, or the check icon and "Done" in Muted Ink Inter 12.5px. In a popup where the user completes the selection, for example "Add spells", "Done" is Success Green and semibold. The mark is a part of the heading text for a screen reader: "Languages, Choose 2".

### Menu and small popup

- **Menu:** a ghost button or a bare button opens a list of actions. An optional bold title (Inter 700, 13px) is over the items and names the list. An item can have a short note in small Muted Ink type at the end of its line, for example "immune". A menu that picks one of its items has radio items. The checked item is bold and has a check mark before its name, in a 16px column that each radio item keeps. An item can be disabled: it is Muted Ink, stays in its place and takes no pick. A menu that picks some of its items, for example a filter, has checkbox items with the square mark, and it stays open after a pick. A ghost trigger with a fixed width can have its label at the left and a down mark at the right, as on a select (`downMark`). The mark has the color of the text. The Class filter of the spells table uses it. The owner can give a menu the width of another part, for example the vitals panel on a phone: the menu is then at least that wide and as tall as the screen lets it be. Narrower than 720px, each item of a menu is 40px tall.
- **Menu of a split button:** a bold title, then items in up to three columns that line up: the label, a bold value, and a Muted Ink note at the end. A Rule hairline separates the items. A disabled item is Muted Ink. An optional note in small Muted Ink text is at the bottom. The menu opens under the control, at its end, or with the width of another part, for example the full width of the panel on a phone.
- **Small popup:** a small panel under the box that opens it, with a title (600, 19px) and its controls, and no close button. It is 320px wide, or it has the width of another part. It is never higher than the space on the screen: a tall popup on a short screen scrolls in its box, so its top stays on the screen. It is not modal. A second click on its trigger, Escape and a click outside close it. Hit points, hit dice and a pool use it.
- **Surface:** the small popup and the menu of a split button have a Raised Paper fill, a 1px Ink border and a shadow in the `--note-shadow` color.

### Toast

- **Toast:** sticky notes at the top centre of the screen, 16px below the top edge and the safe area. They take no space in the page, so a text that comes and goes moves nothing. The toast is above a modal dialog and under a small popup or a menu. Only the X and the buttons of the toast take a tap: a tap on the text or on the note goes through to the page under it, so the toast never takes the tap of the next action.
- **Sticky note:** a flat note color with Note Ink text (Inter 500, 18px, from the left), a 24px folded corner at the bottom right and a soft shadow. It is not tilted. It is 640px wide, or the width of the screen less a 16px gutter on each side, and 80px high or more. A long text wraps. It stays light in the Dark theme. The colors are the colors of the alert note.
- **Status text:** a blue note (`--note-blue`) with one text that says what the last action did. It hides after 6 seconds, but not while the focus is on the toast or the pointer is on its X or its action. A new status text replaces it.
- **Action:** a status text can have one button at the middle of its right side, before the X, for example "Undo" after a cast. It shows and hides with the text, and the text keeps the place of the two buttons at its right. It is out of the live region.
- **Dismiss X:** an X button with the `x` pixel icon, at the middle of the right side. The status text ("Dismiss the message") and the note have the same X. It closes its text at once. It is out of the live region.
- **Error:** a refusal is a red note (`--note-red`). An error is above the small popups and the menus too, because it is about the popup that is open. The sheet and the builder use the same toast for their refusals.
- **Note:** a Note Yellow note above the status text, 12px from it. There are at most two, one under the other: on the sheet, the note of a form that ended is under the concentration note. It stays until its X, or until the app takes it away. A note that only an action can solve has that action in place of the X, for example "Try again".
- **A narrow page:** below 720px, each button of the toast is 40px high.
- **Motion:** a text fades in from 8px above in 0.16s, and the status text fades out in 0.2s. Under `prefers-reduced-motion: reduce`, the toast does not fade or move.
- **Live regions:** the status text and the note are polite status regions.

### Dialogs and the side panel

- **AlertDialog:** a question with Cancel and an action button. The action button has the check icon, or an icon that the owner gives (`actionIcon`), for example the trash icon for a delete. The action is the solid button. With `strong="cancel"`, Cancel is the solid one: use it when the action drops work, as Leave does on a form with changes (see Button weight). Cancel has the focus at the open. A body below the question, for example the list of the picks that a change removes, describes the dialog and scrolls when it is long, so the buttons stay in view. At the close the focus goes back to where it was, or to a control that the owner names when that place is gone.
- **Dialog with no footer:** content to read, such as the About modal of the builder. A normal or narrow Dialog with no footer can still have a row with only the owner's actions and no Cancel, for example "Choose Fighter" in the class modal. The row does not scroll with the body, so the action stays in view.
- **Side panel:** a modal panel at the right side of the window with a title row, a Close button and a body that scrolls. It has the Paper fill and a 1.5px Ink border on its left, over the 40% Ink wash. Close has the focus at the open. Close, Escape and a click outside close it, and the focus goes back to its opener. The full sheet panel of the builder uses it.
- **Backdrop:** each modal, the AlertDialog, the Dialog, the ListModal and the side panel, is over the same 40% Ink wash, the `ui-backdrop` class of `@orc-alchemy/ui`. The wash is dark in the Light theme and light in the Dark theme, so the page steps back in both.

### List rows

A ListRow is a row of a list as a button: the full width, flat, with a Rule hairline under it, and an optional part at its end. Hover and focus give it the Panel fill. The hover fill shows only under a mouse, so a touch leaves no fill on the row that it tapped. The current row (`aria-current`) has an Ink fill and Paper text, and its focus ring is Paper, inside the row, as a current ghost button turns solid. With `currentLook="tint"`, the current row has the Panel fill and a 3px Ink bar at its left, and its focus ring is Ink. Use the tint where the Ink fill would read as a pick, as in the list with a detail panel and in the spell lists of the Spells panel and of the builder, which also make the name bold. The rows of the ListModal are ListRows. With `stayOpen`, a pick of the only row that matches the search text of a ListModal clears the text and puts the focus in the search field. A row that cannot be picked is locked: the lock icon, a dimmed Muted Ink name, and the reason in 12.5px Muted Ink Inter at its right. It keeps the focus and the arrow keys, and a click picks nothing. A row whose pick is on its way has the Panel fill and the busy look on its add mark.

### Scroll cue

A list that has more content past an edge fades at that edge: a 35% Ink shade is darkest at the edge and fades out over about 12px. At the end of the scroll the edge has no shade. The shade is under the rows, so a row keeps the contrast of its text, also when the edge is at the edge of a row. It is static, with no motion. The first use is the list of the ListModal. A list that scrolls from left to right can use it too, as the step rail of the builder on a narrow page. The `useScrollFade` hook and the `ui-scroll-fade` class of `@orc-alchemy/ui` give it.

### List with a detail panel

The main pick of the Background, Race and Feats steps. The list is 250px wide at the left and the panel is at the right, both 440px high, on Raised Paper with a Strong Rule border. A row has a 16px place for the check of the picked row or the lock, the name in Inter 14px, and a short aside in Inter 11px Muted Ink under the name, for example the pack. The name has the full width of the row, and a long aside wraps. The picked row is bold with the check, and a list with more than one pick shows the check on each picked row. The current row has the tint look of a ListRow: the Panel fill and an Ink bar. The Ink fill would read as a pick, which has the check and a bold name. When the list opens with no pick, the panel shows the first option of the list, and the focus does not move to its row. The panel content scrolls, and its action row stays at the bottom on a Strong Rule line. A part narrower than 560px has the list at the full width, 400px high, and the detail opens in a Dialog.

### Class cards and option cards

A class card of the Class step shows the class icon and the name of the class. The cards of a row have the same size, also a card with no icon. A pack class shows its name without the pack, and the pack as small text under the name. A long name makes its card higher, and all the cards of its row get that height. No text goes out of a card. The class block shows the full name on more lines, not cut.

An option card shows only the name, and it is a toggle. In a selection of one pick, a click on another card changes the pick. A selection of more than one pick can have its maximum. Each card that is not picked is then disabled. The reason "Remove a choice first." shows in small text below the name. The full rules are in `docs/design/character-builder.md`.

### Table

The Table of `@orc-alchemy/ui` is a real `<table>`. It has no game words. The column headings are Inter 12.5px bold, at the bottom of the heading rows. A body row is 15px Newsreader, with a Rule hairline above it and 4px padding. The first cell of each row is the row heading, in the body weight. A number column is at the right, in tabular digits.

- **A heading that sorts:** a plain button, with `aria-sort` on its column. The sort mark is the `up` icon (ascending) or the `down` icon (descending), after the text, or before it in a number column. Each icon is a small triangle, 10px wide and 7px high, not an arrow. The mark has a 16px place in each heading that sorts, so a heading does not move when the mark comes or goes. The table does not sort the rows: the app sorts them.
- **A group heading:** centred above its columns, with a Strong Rule hairline under it. The heading of a column with no group is over the two heading rows.
- **A narrow column:** it does not show while the box of the table is narrower than 560px (a container query). At 390px only the other columns show.
- **The scroll box:** the table scrolls sideways in its box, and the page does not. The cells do not wrap while the box is narrower than 560px, and a long text cell wraps in a wider box. The first column stays in place, on the Paper fill, with a Rule hairline at its right. The box takes the focus, so the arrow keys scroll it, and it is a region with the name of the table.
- **A heading row that stays** (`stickyHead`): for a long table that does not scroll in its box. The heading row stays at the top of the page, on the Paper fill, with a Strong Rule hairline under it, and the rows go under it. Not with the scroll box, and not with group headings. The spells table uses it.
- **A column on one line** (`nowrap`): for a short value such as "1 bonus action", the heading and the cells of the column do not wrap. In the spells table, Level, Casting time and Components are on one line, and a Duration wraps at 16rem, so the spare width of a wide page does not go to one column.
- **A column that fits its content** (`fit`): for a short value or a control at the end of a row, for example a number, a box, Edit or Delete. The column has the least width, on one line, and the other columns share the rest of the table. Two such columns are 24px apart, and 12px apart while the box of the table is narrower than 560px. Thus the controls of a row end where the table ends, and they keep their places when the rows change.
- **A column with a width** (`width`): for a column whose longest text is known. The column keeps its width when the rows change.

### Compendium first page

`/compendium` shows the types as one column of cards, with the look of the contents page of a book.

- **Card:** a row with three parts. The name of the type is at the left (25px, weight 560). The total of its items is at the right, in tabular digits. A dotted Strong Rule line is between them. A Rule hairline divides the cards, and a Strong Rule line is above the first card. A card has no frame and no icon. It is one link, and hover gives it the Panel fill.
- **Counts:** below the total, in Muted Ink Inter 12.5px, are the SRD count and the homebrew count, for example "319 SRD" and "4 homebrew". The homebrew count shows only when it is more than 0. The total and the line of the counts keep their height before the counts come.
- **Search:** the box "Search all names" finds the text in the names of all types. While the box has a text, the results show in the place of the cards. A count line is first, then a group for each type. The heading of a group is its name and its count (19px, weight 560). A result is the name as a link, with the source at the right in Muted Ink Inter 12.5px.

### Compendium lists

The frame of a list of the Compendium, from the top: the Back button, the heading row, the filter row of the spells table, the count line, then the items in a Table, or the cards of the classes.

- **Back button:** a link with the look of a ghost button, with the `left` icon and the text "Back to Compendium", which opens the first page. A list has no row of links to the other types. The list of the eldritch invocations reads "Back to Warlock".
- **Heading row:** the name of the type as the heading at the left, and a Name box and a Source select at the right, each under its label. The row wraps when it is narrow. Below 640px the two controls are on one row, and each takes half of the width.
- **Count line:** the count of the items in 15px Muted Ink, for example "12 feats", as a polite live region. While a filter is on, a "Clear filters" link button is after it. The line is 32px high, so the button comes and goes and nothing below moves.
- **Items:** the Table of the items, with a name link in each row heading. When no item matches the filters, one line shows in its place, for example "No feats match. Change the search or clear the filters.".
- **Heading:** the name of the type, in the page title style.

### Compendium entries

- **Frame:** the Back button, then the name of the entry as the heading, in the page title style. An SRD class has its class icon (32px) before its name. See Layout for the measure.
- **On this page:** a class entry is long, so a line under its facts boxes takes the reader to a part in one step. It is a `<nav>` named "On this page": the Label "On this page", then an underlined link to each part that the entry has, in the order of the page (Level table, the name of the subclass choice, Features, Spells, Eldritch invocations), with a Muted Ink "·" between them. The row wraps. A part that a link opens keeps a 16px space above it at the top of the window.
- **Feature and trait headings:** the name of a feature or a trait is a heading in the entry heading style of Typography.
- **Spells of a subclass:** a Table with the columns Level and Spells. The spells of a row are links, with commas between them.

### Stat block

The stat block of a creature prints as lines, as the SRD does, in 16px, and in 15px in the tab of a form. Each fact is a semibold label and its value on one line, and a long value wraps. The groups are the defenses, the ability scores and the other facts, with a 1.5px Ink rule over the first group, between two groups and under the last one. A group with no line has no rule. The ability row has "STR" in semibold over "12 (+1)", centered, and the scores share the width in equal columns. On a phone the numbers are 15px.

The name of a trait or an action is in semibold italic, and its text follows on the same line, at most 62 characters long. "Melee Weapon Attack:" and "Hit:" are in italic. The headings "Actions", "Reactions" and "Legendary actions" are 22px with a 1px Ink rule under them, and the traits have no heading. The flavor text is last, in italic Muted Ink under a Rule hairline. What the block shows, and in which order, is in `docs/design/wild-shape.md`, "The stat block".

### My Content tables

My Content shows the packs in a Table. A row has five cells: the name of the pack, what the pack holds, the number of its items, the "Review N" link, and the On box. The Items, Uses and On columns fit their content, so the name and the content of a pack get the rest of the row. The name is a link to the page of the pack. Above the table are the "New content" menu with the `plus` icon, the "Import a file" link, "Export all" and the pretty-print box. The magic items are in a second Table below the packs. "Packs", "Magic items" and "Packs that could not be read" are section titles on a rule, as the sections of Preferences.

The page of a pack has the Back button, the name of the pack as the page title, and its controls. Its items are in one Table: the name, the type, the On box, Edit and Delete. A pack with two types or more has a "Type" filter above the table. The On heading has a mixed Checkbox for the items that the table shows. The title is 20px under the Back button, as in an entry of the Compendium. The labels "Display name" and "Type" are above their controls at each width. The Type column has one width, and the On, Edit and Delete columns fit their content at the end of the row, so no control of a row moves when the filter changes the rows.

On the two pages, an error of an action, for example a write that failed, is a Danger Red line under the row of the controls. It is not in the toast: it stays until the next action, so the user can read it and try again. When an export has problems, the problems and "Export anyway" are on lines of their own under the controls, and the controls keep their places. The full rules are in `docs/design/compendium.md`, "My Content".

### Import steps

The Import page and the guide to moving from Dungeon Master's Vault show their steps as sections. A step has a Rule hairline above it, with 32px before the line and 24px after it, and 12px between its parts. The title of a step is Newsreader 21px, weight 560, line height 1.25, one size under the page title. The number of the step is before the title, in Muted Ink tabular digits. No design document gives this look. The code is `STEP` and `StepTitle` in `packages/app/src/components/ImportPage.tsx`.

### Add spells popup

A spell selection on the Spells step shows the names of its picks as a comma-separated list by level, then an "Add spells" button with the `sparkles` icon. The button opens a wide Dialog with the parts of the Spells panel: the search, the list by level and the spell view. Each row has a box at its left that adds or removes the spell at once. The title has the left mark at its right. The footer has one "Done" button. A box whose pick is on its way has the busy look. A class that prepares has a prepare section with the names of its prepared spells, with no boxes. Its heading has the prepare count as the left mark at its right: "Choose 1", "Done" or "Remove 1". A class with no limit shows its count as text under the heading: "8 prepared". One "Prepare spells" button after the sections opens the Spells panel in prepare mode. The full rules are in `docs/design/character-builder.md`, "The Spells and Equipment steps".

### Spells panel

The Spells panel is a wide Dialog with `fill`. Its header, its prepare bar and its Spell slots block do not scroll, and the list and the spell view are two panes that scroll apart. The list pane is 240px to 340px wide.

- **Rows:** the selected row has the tint look of a ListRow and a bold name. The Inter caps of a row (the source tag, the box tags, "Known" and "Always prepared") are in Label size. The "C" of the spell with the concentration mark is filled: an Ink box with a Paper letter.
- **Search:** with text in the field, a clear X is at its right end. Escape in a field with text clears it and does not close the panel.
- **Spell slots block:** it has a Rule border, and the prepare bar has a Rule line at its bottom, so the two shaded areas have an edge in the Dark theme too. The block folds with a button in its top-left corner. Folded, its fold bar shows the slots left and the total of each level on one line under the "Spell slots" label: "1st 4/4 · 2nd 3/3 · Pact 2/2". A line that does not fit ends in three dots.
- **On a phone** (600px and less): the panel fills the screen. The three numbers of the header have no frames and are on one line beside the title, which is 22px. The bar is one line, and its builder link shows the pencil and the short text "Builder". The Spell slots block starts folded, and its fold bar is 40px tall. The buttons are 40px tall, and the X is 44px or more.

The full rules are in `docs/design/spells-panel.md`.

### Characters list

- **Character-list row:** a Rule hairline under it and 10px of padding above and below. The name is a link to the sheet: Newsreader 19px, weight 500, with an underline. Under it, the race and the classes are 14.5px in Muted Ink. A character with no race and no class has only its name. The row has the Raised Paper fill, and the tape of the character down its left edge. Before the name is a place 66px wide with the small photo of the character, or else its sticker at 48px, turned by 5 degrees to the right or 6 to the left. An image that does not load gives the sticker, and the place keeps its size, so nothing moves. Narrower than 375px, the gaps in the row are 8px in place of 14px. Home shows this row with no fill, no tape, no photo, no sticker and no actions.
- **Actions of a row:** Export and Delete, link buttons at the end of the row. On a page narrower than 600px they stand one over the other, Export first, so the name has the width.
- **A long name** wraps in its row, also a name with no space. A message of a row, for example why an export failed, shows on a line of its own under the row, so the actions keep their place.
- **With no characters,** the list is one line: "No characters yet. Make a new character, or import a character file."

### The frame of a form

The 13 homebrew forms share one frame. The Review interactivity page has the same frame.

- **Top:** a ghost Back link button above the title, with a text that names the place that it goes to, for example "Back to My Content". The title is a page title: "New spell", or "Edit spell: Penumbral Ray" for a stored item. The title of each section is also a heading of level 2.
- **Save and the problems:** Save is always on, but while a save runs. A new form opens with no problem on show. The problem of a field shows after the user changed the field and the focus left it. A Save with problems saves nothing: it shows each problem under its field, puts the focus in the first field with a problem, and lists the problems in a line beside Save, each as a link to its field. What a Save did shows in the toast.
- **The bar:** Save, a ghost Cancel and the problem line are in the bar at the foot of the window (see Layout).
- **Row lists:** from 720px, the rows of a list have the same columns, so the fields line up down the list, and the labels show above the first row only. The X of a row removes it at once, and a blue information note above the add button says so, with Undo. A row that is not complete has a Muted Ink line under it.
- **A narrow page:** under 720px, each button, select, segment, add button and text field of a form is 40px tall, and the X of a card and of a row is 40px square. Under 520px, the X of a card is in the top-right corner of the card, and the name field has the first row to itself.

The full rules are in `docs/design/homebrew-forms.md`, "The frame of a form".

### Marks on the sheet

- **Signs:** each bonus and modifier on the sheet and in the builder has a sign. Zero is "+0". A negative number has the minus sign U+2212, not a hyphen: "−1", and "1d4−1" in damage dice.
- **Empty value:** a field with no value, for example a character with no race, shows "—" in Muted Ink on a rule of at least 6rem. A speed with no race is "—" with the caption "No race".
- **Disadvantage mark:** "DIS" in Inter 600, 10.5px caps, in Danger Red, after the text of a save or a skill line and after the "To hit" number of a row of Attacks. The highlighter does not go behind it. The "To hit" cell keeps the space of the mark.
- **Damage types:** on the sheet, the name of a magical damage type is in its own color: Acid, Cold, Fire, Force, Lightning, Necrotic, Poison, Psychic, Radiant and Thunder. Bludgeoning, Piercing and Slashing stay in Ink. The colors are `--damage-…` in the CSS of the app, with a value for each theme. The word is always there, so the color is never the only sign.
- **Touch marks:** only on a screen with no hover (`@media (hover: none)`). A box that opens something or that toggles has the corner mark of Shapes: the Armor Class box, the two parts of the Hit points box, the Hit dice box and the Inspiration box. A box that only shows a value has none. An empty Temporary shows a Muted Ink "+". A spell name, a condition name, the words "Death saves", and the name of an item in the Equipment box and in Features & traits have a dotted line under them.

The full rules are in `docs/design/theme.md`, "Touch marks", and in `docs/design/sheet-interactivity.md`, "Marks on the sheet".

### The sheet in a form

- **Form mark:** a green mark at the top right of a number that the form of a creature changes. It is the smaller spark of the `sparkles` icon, four blocks around an empty center, in Success Green, with no edge and no shadow. It is 9px on a large number (Armor Class, Initiative, Speed, an ability modifier) and 6px on the other numbers. It is out of the flow, so no number moves when it comes or goes. A tooltip gives the normal value. On the stroke of the highlighter the mark has the color of the text there.
- **Hit points:** the box has a third part after a Rule line, the normal hit points as text, 17px, with the label "Normal HP". The box keeps its height.
- **Attacks:** the attacks of the creature are the first rows. The rest of the text of an attack is in 13px Muted Ink under its numbers, across the columns. The circles of a limited action are after its name, 15px, in the blue of the uses.
- **The tab of the form:** the name of the creature in 24px semibold, its size, type and alignment in 15px italic, and "Turn back" at the right. Then come the line "Unmerged items" with a chevron, and the stat block.
- **No effect in a form:** an entry with no effect has its text and its controls in Muted Ink. An item that merged into the form also has the box tag "Merged" after its name.
- **No casting:** "No casting in this form" is at the start of the spells rule, in semibold Danger Red.

The full rules are in `docs/design/wild-shape.md`, and in `docs/design/theme.md`, "The form mark".

### Stuck note, alert note and note line

- **Stuck note:** a tilted Note Yellow note above the box that it marks. It takes its own space and overlaps only the top border of the box. It goes only where the user must act.
- **Alert note:** a flat note at the full width of the page block, above the content. Yellow means "you must act", red means "failed", and blue is information. A badge in capitals names the tone: "Action needed", "Failed" or "Note". Only a blue note has a dismiss button.
- **Note line:** a flat yellow line in the flow of a form, with a link button at its end.
- **Note space:** the space of the note of a form or a popup. It is a polite status line that keeps the height of one note line (33px), so a popup keeps its size when the note comes or goes.
- **Status toast:** the sheet has no status line. The toast says what the last action changed and shows the concentration note. See Toast.

### Use bubble

The frame around a feature with limited uses: an Info Blue outline, a Bubble fill and an 18px radius. One circle for each use, and a spent circle gets a scribble. The rest type is in small caps in the top right. When all uses are spent, the outline becomes dashed Muted Ink. The app records the spent uses, and a click on a circle is a sheet change. A pool shows its number large as current / max, with a minus button and a plus button beside it, and a click on the number opens a small popup.

- **Resource parts:** a mark after the name, in small caps, for example the action type. The die is a small square mark after the circles, with a Raised Paper fill and a 1px Ink border ("d10", Inter 600, 11.5px). The unit is in small caps under the number of a pool ("POINTS"); circles show no unit. The facts are one line under the text, and each value has a small caps label before it ("MAX CR 1/2"). "Unlimited" shows in place of the count, at 19px, and an Unlimited bubble is never spent. An action, for example a cost button, shows under the rest type. The mark, the unit and the fact labels share the small caps of the rest type (Inter 500, 10.5px). The rest rules of a 2014 resource are in the tag, as for a 2024 feature: "Short rest: +4, Long rest". When the bubble is 380px wide or less, the circles, the rest type and the action share the line under the name. Under 720px, the unit and the rest type of a pool in such a bubble are in two lines beside the number; a pool with an action keeps the one line. When the bubble of a pool is 240px wide or less, at each window width, the pool is under the name, and the unit, the rest type and the action are below it, on more lines when they do not fit on one. A bubble with circles keeps its one line.
- **Resource group:** the options of a resource are below its bubble, on a 1.5px Info Blue line at the left. An option reads as a normal entry: its name in bold, its mark, its text, and its cost button at the right, so the cost buttons of a group are in one column. When the resource is spent, the line is dashed Muted Ink also, and the text of the options stays in Ink. An option with free uses keeps its own bubble, with its cost button under its rest type. A resource group and a group part are CSS containers: when one is 380px wide or less, the cost button of an option stays at the right of its name, on its baseline, and the text below uses the full width, also in a narrow desktop column.
- **Cost button:** a ghost button, 12.5px, with the cost and the unit: "1 point", "3 points". When less than the cost is left, it is disabled and keeps its place, the focus and its place in the Tab order. A cost with one more rule than its count, as the button of an item that gives a form, shows its reason in the tooltip of the Reason button. A cost that the player chooses has the button "Spend ki points…" (with the unit of the pool), which opens a small popup with a number field (1 at first, from 1 to the count that is left) and Spend. The popup is on top of the page and does not move the layout. A cost menu has the look of a cost button and opens the menu of the split button under it, at its end, for example "Spend a slot" with the sparkles icon. It has no default item. Under 720px a cost button has a tap area 44px high, out of sight; the button keeps its size.

- **Closed bubble:** with a chevron before the name, a bubble can close. A closed bubble keeps its name, its mark, its count, its die, its rest type and its action, and hides its text, its facts and its unit. A closed resource also hides its rest type.
- **Count in a line of the Equipment box** (`UseCount`): the count with no outline. It shows at most 4 circles. More uses show the uses left in a pill: an Info Blue outline, a Bubble fill and Inter 13px, with no minus and no plus. With no use left, the pill is dashed Muted Ink.
- **Use button:** a consumable item has a small ghost button in the place of the count. At a quantity of 0, it is disabled and keeps its place.

The [Features and traits spec](docs/design/features-and-traits.md#the-resource-control) has the rules of the resource control.

### Features & traits box

The box of the sheet has a tab row at the top: All, a tab for each class, Race (Species in 2024), Background, Feats, Items and Other. A tab with no entry does not show. The All tab has six sections, each with a small caps heading on a rule: Resources, Items, Actions, Bonus Actions, Reactions, and Features, Traits, and Feats.

- **Type mark:** in a tab other than All, an action, a bonus action or a reaction has a letter square after its name: "A", "BA" or "R" in Inter 700, 10.5px, in a 17px square with a 1.5px Ink border, a 3px radius and the Raised Paper fill. Its title and its accessible name are the word ("Bonus action"). The letters are on the baseline of the name. When the name wraps, the mark and the chevron stay beside its first line.
- **Pick group:** the name of the selection in bold, and its options below it on a 1.5px Strong Rule line at the left. An option below a group heading has its short name. A resource in a class tab shows as a resource group, on the Info Blue line.
- **Chevron:** a chevron before the name of each entry, group and option closes and opens it, in one bare button with the name, so a click on the name does the same. Under a mouse the name gets an underline on hover. It points right when closed and down when open, and its name is "{name}, open" or "{name}, closed". The text starts below the name, past the chevron. A closed entry shows its name, its type mark, its uses, its rest type and its cost button. A closed resource shows its name and its count only, a closed pick group only its heading, and a closed option is one line. When the name opens something, as the name of an item opens the Inventory, the name is a button of its own, and the chevron alone closes the row.
- **Headings that stick:** the heading of a section, the bubble of a resource group and the heading of a pick group stick at the top of the list on the fill of the box, while the list moves below them.
- **Footer:** the label row under the list, with two link buttons in Inter 11px at its end, **Close all** and **Open all**, and the link button **Organize** at its start. The builder preview and the 2024 sheet have no footer: there, the chevrons change the view only.
- **Organize mode:** under the tab row is a status line, Inter 12.5px on the Panel fill with a small radius, at least 36px high. Each tab item is a short row of a `MoveList`: a 1px Strong Rule border with a 4px radius on Raised Paper, at least 36px high, with the grip (six Muted Ink dots) at the left, the name in bold, and two small ghost buttons with the up and down pixel icons at the right. During a drag the row is at half opacity, and a 2px Ink line shows where it goes. The footer has Edit tabs and Reset at its start and a small solid **Done** at its end. The Edit tabs, Add entries and New tab dialogs are narrow Dialogs.
- **On a phone** (under 720px): the box has no maximum height, and the page scrolls. The tab row of the box sticks below the flag tabs (`top: var(--ui-tabs-height)`, which the flag `Tabs` sets), on the fill of the box. A stuck heading sticks below the two rows (`--ui-sticky-top`). The footer controls are a row between the tab row and the list and scroll with the page, and the label of the box is alone at its foot. The tabs, the plus, the footer links, the cost buttons, the arrows and the grip have a tap area 44px high, out of sight.

The [Features and traits spec](docs/design/features-and-traits.md) has the rules of the tabs, of the closed entries and of the phone layout (`theme.md`, "Phone layout").

### Equipment box

The box of the sheet with the items of the character and the Gold box, which shows all coins converted to gold pieces.

- **Group Equipped:** the small label "Equipped" is above the equipped items, and an Ink rule is below them.
- **A line:** the name and the quantity, "Torch ×10". At the right end is the count of the uses or the Use button (see Use bubble). On a phone a line is 40px high, and the name has the dotted line of a touch mark. A custom item with a blank name shows as "Unnamed item".
- **Columns:** the lines are in one column or in two columns. In one column, they wrap beside the Gold box, then run the full width under it. In two columns, they go down the first column, then down the second column under the Gold box, and the first column has half the lines plus one. A long name wraps, and a long word breaks. See Column balance of the sheet in Layout.
- **Scroll:** the list shows 20 lines and then scrolls in the box, and the Gold box scrolls with it. On a phone the box shows all lines, because the page scrolls.
- **Footer:** it stays in view below the list. "+ Add item" is the dashed button of "+ Add condition", with the full width of its row and its label at the left. The weight line has "Weight" and "96 / 135 lb.", with the mark ("Over capacity") before the numbers in Danger Red small caps. The line stays one line. The link "Inventory" is at the end of the label row, thus the box has the same height with a mark and with none.
- **Gold box:** a button with the hover ring, and the corner mark on a touch screen.

The full rules are in `docs/design/inventory.md`, "The Equipment box".

### Slot circles and square marks

A row of plain circles, and a marked circle fills solid. The color is a prop: Success Green for death-save successes, Caution Orange for failures. With the scribble mark, a marked circle or diamond stays empty, with a Muted Ink outline and a pencil scribble over it, as a spent spell slot or a spent use. The scribble has the outline color of the accent color, and its tape color in the Dark theme. Two drawings take turns. A filled square means "has it", for example a proficiency.

- **A group that changes:** with a change handler, a click on an empty circle marks the first empty circle from the left, and a click on a marked circle clears the last marked one. The marked circles are always together on the left. A circle that can change has a 17px drawing and a tap area of 28px or more. A circle that cannot change has a 15px drawing, and the small size has 12px circles for a narrow column. The group is one Tab stop, and the arrow keys change it by one. Home and End do nothing: they would spend or give back all the slots at once, with no question first. Under a mouse, the circle that a click changes shows a light fill. Narrower than 720px, a spell slot circle and a death save circle of the sheet have a tap area of 40px, and the tap areas do not overlap.
- **Diamond form:** each circle is a diamond, for Pact Magic slots. The diamonds are in the row of their slot level, after the circles, with no "Pact" label.
- **Column:** a group can be a column, with the first circle at the top.
- **Copy:** a copy of a group takes clicks only. It is not a Tab stop, and a screen reader does not see it.
- A spell slot with a scribble is a spent slot, and the change saves at once. The [Spells panel spec](docs/design/spells-panel.md) has the full rules.

### Icons

The app uses text labels. A drawn icon is only an addition to a text: an SVG in `@orc-alchemy/ui`, in the text color (`currentColor`), with `aria-hidden`, so the text names the control or the label. It is not an emoji.

The icons are pixel icons, from Ethan's sprite sheet. The art is a grid of 16 by 16 pixels, a shape of 2-pixel blocks, an edge of 1 pixel above the shape, and a shadow of 1 pixel below it. `PixelIcon` draws an icon at 16px, so each pixel of the art is one CSS pixel. The shape has the text color, the edge has 75 percent of it, and the shadow has 25 percent of it. Thus one drawing is correct on paper, in the Dark theme, and in a solid button. An icon is before the text, with 6px between them, or 8px in a wide button. `Button` and `ButtonLink` take the name of an icon in `icon`.

Each icon has one use:

- **pencil:** a control that opens the builder, a Customize dialog or a homebrew form.
- **check:** a control that confirms and closes: Save or Done of a dialog, of a homebrew form or of the builder, and the action of a confirm dialog. Also the "Done" left mark of a builder selection, and in a list with a detail panel the mark of the picked row and the button "Choose {name}".
- **x:** a control that closes and does not keep the changes: Cancel.
- **download:** a control that writes a file to the device: each Export button.
- **import:** a control that reads a file or pasted text into the app, for example the button of a file field.
- **sparkles:** a control for spellcasting: All spells, Prepare spells, the Cast button of a spell, and the Spend a slot button of a slot cost.
- **moon:** only the Rest button of the character sheet.
- **external:** a link that opens a page of another site.
- **left:** a control that goes back: Back to List and each "Back to" link.
- **plus** and **minus:** plus is for a control that makes a new record, adds to a list or increases a number. Minus is for a button that decreases a number.
- **trash:** a control that deletes a record or removes an item from a list: Delete and Remove, and the action of a question that deletes.
- **dice:** a control that makes a random result: Random character, Re-roll, and the roll buttons and "Roll all" of the hit points of a class in the builder.
- **save:** the Save button of the action row, which writes the character and closes nothing.
- **lock:** a value that cannot change, for example an always-prepared spell. `LockIcon` draws it with no space after it.
- **up** and **down:** the sort mark of a table heading that sorts: up for the ascending order, down for the descending order. `up` is also the icon of the Level up button on the sheet.
- **paw:** only the Transform button of the popup that picks a form of Wild Shape.
- **Class icons:** each SRD class has one icon, with the name of its drawing: `anger` (Barbarian), `note` (Bard), `sun` (Cleric), `leaf` (Druid), `helmet` (Fighter), `figure` (Monk), `shield` (Paladin), `arrow` (Ranger), `dagger` (Rogue), `spiral` (Sorcerer), `chain` (Warlock) and `book` (Wizard). A class icon goes only with the name of its class, but a character of each class can have it as its sticker. In the Class step of the builder, it is in a class card (32px), in the modal of a class and in the header of a class block. In the Compendium, it is in a card of the classes list (32px) and before the name of the entry of a class (32px).
- **Sticker icons:** 67 more icons, for example `paw`, `potion` and the 22 major arcana, are there for the stickers. Of these, only `paw` is also in a control. Their names are in `docs/design/notebook.md`, "The icons".

A confirm dialog shows the check and the x only when its cancel text is "Cancel". A control with no entry in this list has no icon. The full rules are in `docs/design/theme.md`, "Icons".

### Logo

The potion bottle, 16 × 16 pixel art. Show it only at a whole power-of-two scale, with `image-rendering: pixelated`. The liquid swirls in the rail and on Home, but not under `prefers-reduced-motion: reduce`.

## Do's and Don'ts

### Do:

- **Do** read `docs/design/theme.md` before you change a token, a control or a layout rule. It wins over this file.
- **Do** read `docs/design/page-rules.md` before a design question to the owner. A rule there is not a question.
- **Do** use the role tokens and the components of `@orc-alchemy/ui`.
- **Do** use the terms of `GLOSSARY.md`: stuck note, alert note, use bubble, picker, token.
- **Do** make each page work in the Light theme and the Dark theme, and at 390px wide.
- **Do** show a current / max pair as the current value at full size, then `/ max` in Muted Ink.
- **Do** obey `prefers-reduced-motion: reduce` for each motion.
- **Do** keep the space for a mark, a caption or a tag before it shows, so that a change to the play state or a pick in the builder moves nothing.
- **Do** set the columns of a part from the width of the part (a container query), not from the width of the page.
- **Do** give the control that the user clicked the busy look (`aria-busy`) at once when its action can take more than one paint.
- **Do** name the width of each new page: text (720px), standard (960px) or full.
- **Do** give a view one solid button at most, for the action that completes it. Each other button is a ghost button.
- **Do** give each control that takes a tap a tap area at least 40px high, narrower than 720px.
- **Do** show a text that comes and goes in the status toast, so that it moves nothing.
- **Do** give each bonus and modifier a sign, with the minus sign U+2212: "+0", "−1".
- **Do** add each new component of `@orc-alchemy/ui`, and each new state of one, to a section of the gallery (`/dev/ui`). A test of the package fails when a component has no section.

### Don't:

- **Don't** let a stuck note cover the content of the box that it marks.
- **Don't** use a stuck note for information that needs no action. Use Warning Yellow text.
- **Don't** use red for a thing that did not fail.
- **Don't** import a control from `@base-ui/react` in the app. Import it from `@orc-alchemy/ui`.
- **Don't** use an icon in place of a text label, or use an emoji or an icon from another set. A pixel icon from `@orc-alchemy/ui` goes before a text, and a button that shows only an icon has an `aria-label`.
- **Don't** use an icon for a second meaning. A control with no entry in the Icons list has no icon.
- **Don't** make the Dark theme a dark paper color. It is black and white.
- **Don't** load a font from a third party.
- **Don't** make a part wider than its page block, and do not end the action of a header row at the edge of the window.
- **Don't** show a native file input in the app. Use the FileField of `@orc-alchemy/ui`.
- **Don't** make a button solid when it deletes something or drops the work of the user. In such a question the safe button is the solid one.
- **Don't** use a text smaller than 10.5px.
- **Don't** make hover the only way to see or to do a thing. What a hover shows also shows on keyboard focus and after a tap.
- **Don't** hide a control that cannot act now. It stays in its place, disabled, with the reason on the page or in its name.
