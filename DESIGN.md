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

<!-- impeccable:design-map -->
Name: Alchemy 5e
Colors: primary: paper #fffcf5; secondary: info #1e5fb4; tertiary: danger #c2271d; neutral: paper-raised #ffffff; primary: ink #222222; primary: paper-dark #000000; primary: ink-dark #ffffff (+38 more in the sidecar)
Fonts: Newsreader Variable (display, page-title, entry-heading, body); Inter Variable (label, section-label, button, note)
Type sizes: display clamp(52px, 10vw, 84px), page-title 28px, entry-heading 19px, body 17px, label 10.5px, section-label 11.5px, button 13px, note 13.5px
Radius: none 0, xs 2px, sm 4px, md 6px, lg 10px, bubble 18px, pill 999px
North Star: "Paper"
Rules:
- The Role Token Rule. Use only the role tokens of `packages/ui/theme.css`.
- The Red Means Failed Rule. Red is never a tab color and never decoration.
- The Contrast Rule. Text has a contrast of 4.5 : 1 or more on its background.
- The Underlined Link Rule. A link is Ink with an underline.
- (+5 more)
Elevation:
- Lift: --lift
- Tab shadow: 0 3px 6px -4px var(--note-shadow)
- Note shadow: 0 4px 8px -5px var(--note-shadow)
- Modal shadow: 0 22px 50px -18px var(--note-shadow)
- Desk edge: 0 0 0 1px color-mix(in srgb, var(--rule-strong) 35%, transparent), 0 0 28px -6px var(--note-shadow)
- (+1 more)
Don't:
- Don't let a stuck note cover the content of the box that it marks.
- Don't use a stuck note for information that needs no action.
- Don't use red for a thing that did not fail.
- Don't import a control from `@base-ui/react` in the app.
- Don't use an icon in place of a text label, or use an emoji or an icon from another set.
- Don't use an icon for a second meaning.
- Don't make the Dark theme a dark paper color.
- Don't load a font from a third party.
- Don't make a part wider than its page block, and do not end the action of a header row at the edge of the window.
- Don't show a native file input in the app.
- Don't make a button solid when it deletes something or drops the work of the user.
- Don't use a text smaller than 10.5px.
- Don't make hover the only way to see or to do a thing.
- Don't hide a control that cannot act now.
Components (43): Buttons, Button weight, Chips, Navigation, Toast, List rows, Scroll cue, Table, Compendium first page, Compendium lists, Compendium entries, My Content tables, Import steps, Add spells popup, Spells panel, Characters list, Use bubble, Equipment box, Icons, Logo, Button, Solid button, Busy button, Split button, Text field, Picture select (+17 more in DESIGN.md)
Map: docs/design/theme.md
Map: docs/design/homebrew-forms.md
Map: docs/design/spells-panel.md
Map: docs/design/sheet-interactivity.md
Map: docs/design/character-builder.md
Map: docs/design/compendium.md
Map: docs/design/features-and-traits.md
Map: docs/design/page-rules.md
Full: .impeccable/design-full.md (read a section when you need its detail)
