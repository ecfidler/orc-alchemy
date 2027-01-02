# @orc-alchemy/ui

The shared theme and controls of the Alchemy apps. The spec is
[`docs/design/theme.md`](../../docs/design/theme.md).

The package is private and source-only: it ships TypeScript and CSS, and has
no build step. React is a peer dependency.

```bash
bun run typecheck
bun run test       # vitest
```

## Use it in an app

1. Add `"@orc-alchemy/ui": "workspace:*"` to the app's dependencies.
2. Import the theme after Tailwind in the app's CSS:

   ```css
   @import "tailwindcss";
   @import "@orc-alchemy/ui/theme.css";
   ```

3. Put a copy of `themeHeadScript` in a classic `<script>` in the `<head>`
   of the app's `index.html`, before the module script. It applies a stored
   theme before first paint. `packages/app/src/index-html.test.ts` is a
   test that keeps the copy the same.

## Exports

- `./theme.css`: the role tokens in light and dark, the `dark` variant, the
  fonts, the grain, the body defaults, the focus ring, the shell, flag
  tab and alert note styles (`src/shell.css`), the button, split button and
  toggle styles (`src/button.css`), the fieldset and field styles (`src/field.css`), the
  file field styles (`src/file-field.css`), the
  flash (`src/flash.css`), the checkbox and radio styles
  (`src/check.css`), the number field styles (`src/number-field.css`), the
  alert dialog, modal dialog, small popup and tooltip styles (`src/dialog.css`),
  the select, combobox, autocomplete and menu styles (`src/select.css`),
  the list modal, token, picker, number toggle, segmented toggle and chips styles
  (`src/picker.css`),
  the list with a detail panel (`src/list-panel.css`),
  the paper pattern, stuck note, note line and use bubble styles
  (`src/paper.css`), the resource group, resource option and cost button
  styles (`src/resource.css`), the tabs styles (`src/tabs.css`), the table styles
  (`src/table.css`), the step rail and
  left mark styles (`src/rail.css`), and the toast styles
  (`src/toast.css`).
- `.`: the components and hooks.
  - `Button`: Base UI Button with `variant` ("ghost", "solid", "link",
    "plain" or "bare"),
    `size` ("small", "normal" or "large") and `type` ("button" or
    "submit"). A ghost button with `aria-current` shows as solid. For a
    button that is on or off, use `Toggle`. A plain button has the look of
    the text around it, with a line under a mouse, for example a name in a
    list that opens more; like a link button it has no size. A bare button
    has no look of its own and no size: its `className` draws it all, for
    example a part of a box that opens a popup. For the other variants,
    `className` is for layout and spacing; colors and borders come from the
    variant. It gives a ref.
    `icon` is the name of a pixel icon to show before the text. A button
    with an icon and no text needs an `aria-label`. With `disabled` and
    `focusableWhenDisabled`, a disabled button keeps the focus and its
    place in the Tab order.
    Under 720px, a part with the class `ui-tap-links` makes its link
    buttons 44px high for a finger; a negative margin keeps the layout.
    The class `ui-tap-area`, with `--ui-tap-inset` (an `inset` value),
    gives a control a tap area out of sight around it.
    Styles: `src/button.css`.
  - `ReasonButton`: a `Button` that can be disabled with a `reason`
    (ORC-602). With a `reason`, it is disabled, keeps its place in the Tab
    order, and has the reason as its description. A tooltip under it shows
    the reason (Base UI Tooltip): while a mouse is on it, while it has the
    keyboard focus, and after a tap until a press elsewhere. Escape hides
    the tooltip and closes nothing else. With `reason={null}` it is a plain
    `Button`, and it stays the same element, so it keeps the focus. It
    takes the other props of `Button` and gives a ref. Styles:
    `src/dialog.css`.
  - `useTooltip`: the tooltip of a `ReasonButton` for another control
    (ORC-659). It takes the `content`, or null for no tooltip, and gives
    `trigger` (`TooltipTriggerProps`, the props for the control) and
    `tooltip` (put it beside the control). The content is always the
    description of the control. `press: "hide"` is for a control that
    keeps its click: a press hides the tooltip, and a tap does not show
    it. `align: "center"` is for a small control. With `hidesOnScroll`, a
    scroll hides it.
  - `ButtonLink`: a link with the look of a button. Like `FlagTab`, it
    takes the link element as `render`. It takes `className` and `icon` as
    `Button` does. Its variant is "ghost" or "solid".
  - `ListRow`: a row of a list as a button (Base UI Button), the full
    width, flat, with a hairline under it. It is a grid of two columns:
    the content, then an optional part at the end, for example a mark or
    tags. Under a mouse or the focus it has the panel fill. With
    `aria-current` it has the ink fill, paper text and a paper focus ring,
    as a current ghost button is solid. With `currentLook="tint"`, the
    current row has the panel fill, ink text and an ink bar at its left
    instead: the look of a row that is being read, not picked (ORC-488).
    The rows of `ListModal` are
    ListRows. It gives a ref. `className` is for layout and spacing, for
    example the padding. With `disabled` and `focusableWhenDisabled`, the
    row keeps the focus and a click does nothing. Styles: `src/picker.css`.
  - `Toggle`: Base UI Toggle, a button that is on or off. It has the
    ghost button look and is solid while it is pressed. On its own it
    takes `pressed` and `onPressedChange`. It takes `className` as
    `Button` does. `variant="bare"` has no look of its own, pressed or
    not, as a bare `Button`: its `className` draws it all. A Button or a
    Toggle with `aria-busy` (its action is on its way, ORC-369) is solid
    and 1px lower: the pressed look. Styles: `src/button.css`.
  - `ToggleGroup`: Base UI ToggleGroup, a group of toggles. Name it with
    `aria-label` or `aria-labelledby`. Its `value` lists the pressed
    toggles by each toggle's `value`; the owner changes it from each
    toggle's `onPressedChange`. Only one toggle is pressed unless
    `multiple` is set. The group is one tab stop, on its first toggle:
    Left and Right, Home and End move in it, and Space or Enter presses.
  - `Checkbox`: Base UI Checkbox with a square mark: a filled square while
    it is checked. It is controlled by `checked` and `onCheckedChange`.
    Give it a visible `label`. A click on the label also checks the box.
    With `busy`, the box is `aria-busy` and has a solid fill in the muted
    ink: its change is on its way (ORC-376). The owner takes `busy` away
    in the render that changes `checked`.
    Without a label, give it an `aria-label`. With `label`, `name` names
    the box when the label is not the right name (it is not a form field
    name). A test finds a box by its role and name, and reads it with
    `toBeChecked()`. `tabIndex={-1}` takes the box out of the Tab order,
    for a box that a key on another control also changes, for example
    Space on a row of a list that is one Tab stop; a mouse and a screen
    reader still reach it. `aria-describedby` names the element that
    describes the box, for example the reason that it is disabled.
    Styles: `src/check.css`.
  - `LockIcon`: a closed lock, the `lock` pixel icon with no space after
    it, for a value that cannot change. It has `aria-hidden`
    and does not shrink in a flex row, so put a text beside it.
  - `PixelIcon`: a pixel icon, 16px, drawn as an SVG in the text color,
    for the start of the text of a button, a link or a label. `name` is "pencil",
    "x", "check", "download", "moon", "sparkles", "external", "left",
    "plus", "minus", "trash", "import", "dice", "save", "lock", "up",
    "down", "anger", "note", "sun", "leaf", "helmet", "figure", "shield",
    "arrow", "dagger", "spiral", "chain", "book" or one of the 67 icons
    for stickers (`PixelIconName`). It has `aria-hidden`. `docs/design/theme.md`,
    "Icons", gives the one use of each icon. In a `Button` or a
    `ButtonLink`, use `icon`. Styles: `src/button.css`.
    `className` is for layout.
  - `NumberField`: Base UI NumberField, for a whole number. Its role is
    textbox. It is controlled by `value` (a number, or null when it is
    empty) and `onValueChange`, which gets the number after each change.
    A typed number outside `min` and `max` still reaches `onValueChange`,
    so the app decides what to keep; the limits stop only the Up and Down
    arrow keys. It shows numbers with no grouping. Put it in a label, or
    give it an `aria-label`. With `disabled`, it takes no input and has the
    look of a disabled button: muted text and a `--rule-strong` border.
    `onValueCommitted` gets the number when the player is done with it: at
    the loss of the focus after a typed change, at Enter (the focus stays
    in the field), and at each step of Up and Down. With `stepFromValue`,
    Up and Down step from `value` and drop a typed number that is not
    committed yet, and a step outside `min` and `max` does nothing.
    `inputRef` is a ref to the input element, for example to move the
    focus to it.
    Styles: `src/number-field.css`.
  - `TextInput`: Base UI Input, a boxed one-line text field. Its role is
    textbox. It is controlled by `value` and `onValueChange`, which gets
    the whole text after each change. `width` is "normal" (the default, up
    to 26rem), "short" (up to 7rem) or "full". `onBlur` and `onKeyDown`
    reach the input, for example to write the text on blur or on Enter.
    With `autoFocus`, the input gets the focus when it first shows; a
    later render does not move the focus. `maxLength` is the most
    characters that it takes. Put it in a label, or give it an
    `aria-label`. `aria-describedby` names a text that describes it, such
    as a hint under it. `TextArea` is the same for more than one line, as a
    native textarea with `rows`. It takes `onBlur` too, but no `onKeyDown`:
    Enter in it is a new line. Styles: `src/field.css`.
  - `FileField`: a box that takes one file (ORC-430). Its `label` is the
    text of a button that opens the file dialog, and the name of the
    native file input in that button, which only a screen reader sees. A
    file dropped on the box works too. `onFile` gets the file; while the
    promise that it gives is on its way, the field is busy, says which
    file it reads, and takes no other file. `accept` filters the dialog
    only: a dropped file is not checked. `hint` is a line under the
    button, and it describes the input. Styles: `src/file-field.css`.
  - `AmountField` and `useAmount()`: a NumberField for an amount of 0 or
    more, with its state. `useAmount(initial)` gives the state: `value`,
    `onValueChange`, `note`, and `submit(act)`, which gives the amount to
    `act` when the field has a number of 0 or more and else sets `note` to
    `AMOUNT_NOTE` ("Type a number of 0 or more."). A change removes the
    note. `AmountField` takes the state as `amount`. Its `label`, "Amount"
    by default, shows above the field; with `showLabel={false}` it is only
    the name of the field. Its text is selected at the focus, so a typed
    number replaces it. Styles: `src/number-field.css`.
  - `NoteSpace`: the space of the note of a form, a polite status line
    with one `NoteLine` for its `note`, or empty for null. It keeps the
    height of a note line, so a popup keeps its size when the note comes
    or goes. Styles: `src/paper.css`.
  - `selectOnFocus`: an `onFocus` handler for an element around a field.
    It selects the text of the field at the focus, so a typed number
    replaces it. `AmountField` has it already.
  - `RadioGroup` and `Radio`: Base UI RadioGroup and Radio. The group has a
    name (`aria-label` or `aria-labelledby`), a controlled `value`, and
    `onValueChange`. Each `Radio` has a `value` and a visible `label`. The
    group is one tab stop, and the arrow keys move the choice. Styles:
    `src/check.css`.
  - `Fieldset`: Base UI Fieldset, a group with a visible `legend`. The
    legend names the group, or `name` does when the legend is not the
    right name. The legend is a `<div>`, not a `<legend>`, so a test finds
    a group by its role and name. `errors` show at the end of the group
    and describe it. `action` is a small control at the end of the legend
    row, after the rule, for example a `variant="link"` Button that removes
    the section. It is not a part of the group's name, so give it its own
    name. `look="section"` shows the legend as a section title on a rule;
    `look="block"` is a part of a section, for example a part the user
    added, with a rule on its left, a plain bold legend and an X `action`.
  - `SectionHeadings`: with it around a form, the legend of each
    `look="section"` Fieldset inside is a heading of its `level` (2 or 3),
    so a long form has an outline for a screen reader (ORC-489). A
    fieldset in a section is a part of it, and its legend is not a
    heading.
  - `Field`: Base UI Field, for one control. It shows its `errors` after
    the control, as a list named "Problems: {label}", and is invalid while
    it has some. A Base UI control in it gets the list as its description.
    With `reserveError`, it keeps a line of space below the control for
    the errors, so the layout does not move when they show. A TextInput or
    a TextArea that is invalid has a danger border (ORC-489).
  - `FieldErrors`: the error list alone, for errors that belong to no
    field or group.
  - Styles for the three: `src/field.css`. A legend is semibold.
  - The `ui-flash` class: put it on a part that the user just added. The
    part flashes once in the note yellow, 10px past its edges, with
    rounded corners, and its layout does not move. With
    `prefers-reduced-motion: reduce` it does not flash. Styles:
    `src/flash.css`.
  - `useConfirm()`: the themed stand-in for `window.confirm`. It returns
    `[confirm, dialog]`. Render `dialog` in the component, and call
    `await confirm(question, action, cancel, options)`: it is true when
    the user picks the action button, and false on the cancel button or
    Escape. `action` is the button text, "OK" by default. `cancel` is the
    text of the button that says no, "Cancel" by default. `options` can
    give `body`, an element below the question such as a list, and
    `finalFocus`, `actionIcon` and `strong`, as on `AlertDialog`. The
    cancel button has the focus when the dialog opens.
  - `AlertDialog`: the dialog that `useConfirm()` shows. The owner sets
    `open`, and closes it from `onAnswer`. Its `children` are the body
    below the question: the body describes the dialog, and it scrolls
    when it is long. When it closes, the focus goes back to where it was
    when it opened, or to `finalFocus` (a ref) when that is given, for
    example when the place of the focus closed with the dialog's open.
    `actionIcon` is the icon of the action in the place of the check, for
    example `"trash"` for an action that deletes. `strong` is the solid
    button: `"action"` by default, or `"cancel"` when the action drops
    work, for example Leave on a page with changes (ORC-489).
    Styles: `src/dialog.css`.
  - `Dialog`: Base UI Dialog, a modal with a `title`, a body (`children`)
    that scrolls, and a footer: Cancel, then the owner's `actions`. It is
    up to 720px wide, and at 600px and less it fills the screen. When it
    opens, the focus goes to the first control of the body (any control
    that takes the focus). If the body shows its controls later, for
    example after it reads data, the first one gets the focus when it
    shows, unless the focus is in the body already. Cancel, Escape and a
    click outside call `onOpenChange(false)`; the dialog stays open until
    the owner sets `open` to false, so the owner can ask first. A
    ListModal, an AlertDialog or a Dialog that the body opens shows above
    it, Escape and a click outside close only that one, and the focus
    comes back into the dialog. When it closes, the focus goes to
    `finalFocus` (a ref, or a function that runs at the close), or else
    back to where it was before it opened. `initialFocus` (a ref, or a
    function that runs at the open) gives the focus to another element at
    the open; `initialFocus="cancel"` gives it to Cancel, as an AlertDialog
    does, when the action would end or delete something (ORC-487). With `size="narrow"` it is up to 520px wide, for a short
    form or list; at 600px and less it fills the screen too. With
    `size="wide"` it is up to 1100px wide. A dialog of any size takes
    `footer={false}`, for content to read: it has no Cancel, and an X
    named "Close" at the end of the header row closes the dialog. A
    normal or narrow dialog with `footer={false}` can take `actions`: they
    show in a footer row with no Cancel, which does not scroll with the
    body (ORC-367). A wide dialog with `footer={false}` takes no `actions`. With `size="wide"`, the owner can then give a `header` in
    place of the title row: the `title` does not show, and it still names
    the dialog. When the first element of the `header` has the attribute
    `data-title-row`, its title takes a full row of its own at 600px and
    less: the X is in that row, and the rows below the title go to the end
    of the header, under the X. The owner makes the title fill the row. In a
    dialog with `footer={false}`, the focus goes to the
    first control of the body when the body has one, else to the first
    action of the footer row; else the X gets the focus. Under 720px the X is 44px. When `initialFocus` gives
    null or its ref is empty, the focus goes as by default, also to a
    control that the body shows later. The backdrop is the list modal's
    ink wash. A wide dialog with `fill` is the height of the window less
    its margin, and its body has no padding and no scroll of its own:
    the body is a flex column, and the owner lays out its parts and sets
    which of them scroll, for example two panes that scroll apart.
    A dialog of the normal size can have a `rail`: a row between the title
    and the body, for example a `StepRail`, which does not scroll with the
    body. With `fixedHeight` it keeps one height, 640px or the height of the
    window less its margin, when the body changes, and the body scrolls. At
    600px and less it fills the screen as the others do (ORC-600).
    `style` takes CSS variables for the parts in the dialog, for example
    those of `accentStyle` (ORC-647). Styles: `src/dialog.css`.
  - `SidePanel`: Base UI Dialog, a modal panel at the right side of the
    window, over the page. It is the full height of the window and up to
    440px wide. Under 720px it is the full width. It has a title row with
    the `title` and a Close button, and a body (`children`) that scrolls.
    It has no footer. When it opens, the focus goes to Close. Close,
    Escape and a click outside call `onOpenChange(false)`. When it closes,
    the focus goes back to the element that opened it, or to
    `finalFocus`. The backdrop is the list modal's ink wash. It does not
    move when it opens or closes. A ListModal, an AlertDialog or a Dialog
    that the body opens shows above it. Styles: `src/dialog.css`.
  - `SmallPopup`: Base UI Popover, a small panel under a box, with a
    `title` and its controls (`children`), and no close button. The owner
    gives the opener as `trigger`, a `Button` element whose name says
    what it opens, and controls `open` and `onOpenChange`. A click on the
    trigger opens it; a second click, Escape and a click outside close it.
    At the open, the focus goes to the first field of the popup (else its
    first control); at the close, it goes back to the trigger. The owner
    closes it after an action. It opens under `anchor`, by default the
    trigger, for example under the box that holds two triggers. With
    `widthOf`, it has the width and the left edge of that element, for
    example the panel that holds the box on a narrow page. It is 320px
    wide by default. It is not modal. With `takeFocus={false}`, the open
    and the close move no focus, for a popup that a mouse over its box
    opens. Styles: `src/dialog.css`.
  - `Select`: Base UI Select, a pick of one value from a list. Its role is
    combobox, and its text is the picked option. It is controlled by
    `value` (null while nothing is picked) and `onValueChange`. Each of
    its `options` is a `[value, label]` pair; an option with a null value
    gives null. `placeholder` shows while nothing is picked, and also for
    a value that is not an option. Put it in a label, or give it an
    `aria-label`. Styles: `src/select.css`.
  - `PictureSelect`: a pick of one value whose options are pictures, for
    example a color (ORC-651). It is a button under its `label` with the
    `picture` and the name of the pick, and a `SmallPopup` with one radio
    group. `value` is undefined for the default, and `onValueChange` gives
    undefined for it. The `defaultOption` has a row of its own, and the
    `groups` are under it in rows of `columns`; a group with a `name` has a
    heading. The arrow keys move the focus and pick nothing. The name of
    an option is its accessible name and shows in a tooltip. Styles:
    `src/picture-select.css`.
  - `Combobox`: Base UI Combobox, for an action such as "add this" from a
    long list. The user types to filter the `options`, and a pick calls
    `onPick` and clears the field. It keeps no value.
  - `Autocomplete`: Base UI Autocomplete, a text field with
    `suggestions` that it filters as the user types. The user can also
    type any other text. It is controlled by `value` and
    `onValueChange`. With `openOnClick`, a click on the field opens the
    list, and the list shows each suggestion while the text is empty, is
    a suggestion, or is the placeholder (ORC-489).
  - `Menu`: Base UI Menu, a ghost button named `label` that opens a list
    of actions. A pick of one of its `items` calls `onPick`. `icon` shows
    a pixel icon before the label, as on `Button`. `downMark` puts the
    label at the left and the down mark of a select at the right, for a
    button with a fixed width. `buttonRef` gives a ref
    to the button, for example to give the focus back to it when a dialog
    that an item opened closes. An item (`MenuItem`) is
    `[value, text, note?]`: the note is short, in small muted type at the
    end of its line, and a part of the item's name. A space separates the
    text and the note in the name, for example "Chain Mail 16". `title`
    shows a bold title over the items and names the list. With `checked`
    (the value of one item), the items are radio items (`menuitemradio`):
    the checked item is bold, has a check mark before it, and has
    `aria-checked`. `disabledValues` keeps those items in the list,
    muted, and they take no pick. `widthOf` (a ref) gives the list the
    width and left edge of that element, for example the panel of a
    narrow page, with no height limit of its own. On a phone (under
    720px) each row is 40px tall (ORC-486). With `checkedValues`
    (the values of some items), the items are checkbox items
    (`menuitemcheckbox`) with a check box, and a pick does not close the
    menu. Do not give `checked` and `checkedValues` together. `variant="bare"`
    gives a button with no look of its own: its `className` draws it all,
    and `children` is its content, for example a box of the page that
    opens the menu. Then `label` is its name only. `tooltipTrigger` takes
    the `trigger` of a `useTooltip` for that button. The props are a union:
    a ghost button takes `size` and `icon` and no `children`, and a bare
    button needs `children` and takes no `size` or `icon`. A prop of the
    other variant is a type error.
  - Combobox, Autocomplete and Menu take their list styles from
    `src/select.css`. Menu takes `className` for its button.
  - `SplitButton`: a `Button` with an arrow part that opens a Base UI
    Menu. The two parts are buttons in a group (`aria-label` names it).
    The main part shows `children` (and `icon`), calls `onClick`, and
    takes `disabled` and `aria-describedby`, for example a hint under the
    control. The arrow part is named `menuLabel`, which is also the title
    and the name of the menu, and takes `menuDisabled`. Each of its
    `items` is `{ value, label, detail?, aside?, disabled? }`, in up to
    three columns that line up: the label, the detail in bold (the column
    shows only when an item has one), and the aside, muted, at the end. A
    pick calls `onPick` with the value. `menuNote` shows at the bottom of
    the menu and describes it. The menu opens under the control, at its
    end; with `widthOf`, it opens under that element with its width. With
    no items it is a plain Button. `menuLabel` is required when the owner
    gives `items`, also null; without `items` the control takes no menu
    props. `variant` is "solid" (the default) or
    "ghost". Styles: `src/button.css`.
  - `ListModal`: Base UI Dialog with a title, a close X and one list of
    `items` that scrolls. Each item is `{ value, label, example?, group?,
    note? }`. A `note` shows only on the token of a pick in a `Picker`.
    Each row is a button named by its `label` and described by its
    `example`, with a mark: "Add", or the text of `mark`, for example
    "Choose". An item with `unavailable` (a reason text) is a locked row:
    the lock icon, a dimmed name and the reason small at the right in the
    place of the mark. It is disabled but keeps the focus, the reason
    describes its button, and a click picks nothing. An item with `busy`
    is a pick on its way (ORC-369): its row is `aria-busy` and has the
    pressed look, until the owner takes `busy` away in the render that
    shows the pick. The owner sets `open` and gets
    `onOpenChange`. The X, Escape and a click outside close it. At 600px
    and less it fills the screen. By default a pick calls `onPick` and
    closes the modal. With `stayOpen`, it stays open: the caller takes the
    picked item out of `items`, and the focus goes to the next row. Then
    the footer shows `picked` as a polite status and Done. The text is
    "3 picked", or what `pickedText(n)` gives, for example "3 on the
    form". In either mode, `search` adds a search field that filters by
    name, example or group. With `stayOpen`, a pick of the only row that
    the search text shows clears the text and puts the focus in the
    search field (ORC-489).
    Rows of one `group` show under a small heading. The focus goes to the
    search field, or else to the first row, when it opens. Up and Down,
    Home and End move between the rows. When it closes, the focus goes to
    `finalFocus`, or else back to where it was before it opened.
    `finalFocus` is a ref, or a function that runs at the close, for an
    element that the pick made (the page is still inert then, so the
    function finds it with a ref or a DOM query). The backdrop is a 40%
    ink wash, as in the prototypes, the class `ui-backdrop` of each modal.
    The list has the scroll cue (`useScrollFade`): each edge with more
    rows past it has a shade, the lower edge before the end of the scroll
    and the upper edge after a scroll (ORC-512).
  - `ListPanel`: a list with a detail panel. The list of `items`
    (`ListPanelItem`: `value`, `label`, `aside`, `unavailable`) is at the
    left, 250px wide, and the panel at the right; the two have one fixed
    height, 440px, so a change of the current row moves nothing. A row is
    a ListRow named by its `label`; its `aside`, small under the name, for
    example a pack name, and its `unavailable` text describe it. A row
    with `unavailable` has the lock icon and a dimmed name, and a click
    still shows it. The row of `picked` is bold with the check icon.
    `picked` can be a list of values, for a list with more than one pick.
    A click on a row makes it current (`aria-current`) and shows it in the
    panel: `detail(item, place)` is the content, which scrolls, and
    `action(item, place)` is the row at the bottom, for example a reason
    and a Choose button. The part picks nothing itself. The current row
    has the tint look of a ListRow. Before a click, the panel shows
    `emptyText`. `defaultCurrent` shows that row at the mount and gives it
    the focus, unless `focusCurrent` is false. `showFirst` shows the first
    row at the mount, without the focus. `search` (`placeholder`) adds a
    search field that filters by name, with one line for no result.
    `fixedRow` (with an optional `icon`) is a last row that does not
    scroll and that the search does not filter. Tab, Up and Down, Home and End work as in
    a ListModal, and Down in the search goes to the first row. When the
    part is narrower than 560px (a container query), the list has the
    full width and 400px, the panel does not show, and a click opens the
    detail in a `Dialog` named by the label, with the action in its
    footer. The dialog closes when its item is picked or loses its pick,
    and the focus goes to the row of the item (ORC-611). After a pick,
    `focusAfterPick(value)` can give another element. Styles: `src/list-panel.css`.
  - `Token`: a pick, a small box with its `label` and an X named
    "Remove {label}" (or "Remove {name}", or `removeName` whole) that
    calls `onRemove`. Without `onRemove` it has no X. A long label wraps
    inside it. Its `children` are a small control after the label, for
    example a small NumberToggle. `marked` gives a thicker border, a
    note-yellow bar on the left and semibold text, for example for a
    changed value; say so in a name too. The label has one of three
    modes, and props of two modes together are a type error:
    - Plain: a text.
    - `onOpen`: a button named `openName` (or the label), with an
      optional muted `openHint` such as "Change", for a slot that holds
      one value. The button opens a list for a new value.
    - `popup` (the props of a `SmallPopup` but the trigger and the
      anchor): a button named `openName` (or the label) that opens a
      SmallPopup under the token. The owner controls `open`. With
      `popupOnHover` too, a mouse over the token opens that popup with no
      focus move, and the mouse leaving the token closes it, unless a
      click opened it. A press on the token's other controls keeps it
      open; a touch does not open it.

    `note` is a short muted text after the label, a part of the token's
    text. `look` is "plain" (the default) or "dashed" (a dashed border, for
    a token that the app adds by itself). With `groupName`, the token is a
    group with that name. `marker` draws it as a page marker in a CSS
    color, for a row of status tokens in a box: 30px high, a pale body
    with caps, and a darker end that holds the X. With no X the end is
    narrow. `endAction` puts a button with a text in the end, in place of
    the X, for a removal that is an action of its own. The class
    `[--marker-border:2px]` gives a marker an ink border. The class
    `ui-slap` makes a token land with a short slap when it mounts.
    SlotCircles that change, as a child, draw 15px circles with a 24px tap
    area, so the row fits in the token.
  - `Tokens`: tokens on one line that wraps. After an X removes its token,
    the focus goes to the next X, or else to the first button after the
    tokens. When the X goes and its token stays, the focus goes to the
    token's label button.
  - `AddButton`: a wide ghost button, "+ {label}" on the left, and
    "{remaining} options" ("1 option") on the right, which describes the button. With
    `detail`, it shows that text after the label in place of the count,
    and the text describes the button. It gives a ref.
  - `Picker`: some `value`s from a long list of `options` (ListModal
    items). The picks show as Tokens in the order of `options`, then an
    AddButton opens a ListModal with `stayOpen`, and `search` and
    `pickedText` when the app gives them. `onValueChange` gets the new
    list: a pick goes at the end, and a value that is no option stays. An
    option with `unavailable` is a locked row, and it is not in the count
    of the add button. When a pick makes the picker `blocked`, for
    example the last pick of a selection, the modal closes and the focus
    goes back to the add button. `reserve` is a number of token lines (28px each)
    that the token line keeps, also with no pick, so a pick does not move
    what comes after the token line. An option with `busy` has a busy
    row, or a busy X on its token, and while an option that is not picked
    is busy, the AddButton is busy too (a modal that closed first leaves
    the busy look on it). `blocked` is the reason that the picker
    takes no more picks, for example "Remove a choice first.": the
    AddButton is then disabled but keeps the focus, and shows the reason
    in place of the count, as its description and tooltip (ORC-370).
    `addFirst` puts the AddButton above the token line, so the button
    stays under the heading and the reserved place is below it (ORC-371).
  - `SegmentedToggle`: a segmented toggle on ToggleGroup for one of
    `options` (`[value, label]` pairs), for example None / Fixed / Scaled.
    A `value` that is no option presses no segment. `size="small"` fits in
    a token. With `fill`, the segments are the equal cells of a grid, with
    1px ink lines between them; give the columns in `className`, for
    example two on a narrow page and four on a wide one. With `disabled`,
    it takes no input. Name it with `aria-label` or `aria-labelledby`.
  - `NumberToggle`: a SegmentedToggle for one of `values` (numbers, and
    null for "None"). `size="small"` fits in a token. Name it with
    `aria-label` or `aria-labelledby`.
  - `Chips`: number chips from low to high, each a Token, and a
    "+ {addLabel}" Menu of the `options` that are not on a chip. `name`
    gives a number's name for the X and the menu, for example "Row 4".
  - `AddChip`: a dashed token-size button, "+ {label}", with the look of
    the Chips add menu, for one empty slot that the caller fills, for
    example from a ListModal. The "+" is not a part of its name.
  - `XButton` takes `size="small"` (24px), as in a token, and `busy`:
    `aria-busy` and the pressed look while its action is on its way.
    `Token` passes its `busy` to its X. With `icon` it draws the `x` pixel
    icon in place of the two lines, as on the Toast (ORC-578).
  - Styles for these: `src/picker.css`.
  - The paper patterns (`src/Paper.tsx`). They have no game meaning. A box
    that holds content is a group named by its label. In a box that shows
    a value, the value is the group named by the label, so a screen reader
    reads the label with the value, and a test finds the value by its
    label. `className`, where a pattern takes it, is for layout. In a part
    with the class `ui-cut-out`, the boxes look cut out of paper (ORC-644).
    `ui-cut-box` gives that look to a box that the app draws itself.
    - `Tape`: a strip of washi tape, 96px wide, over the top edge of a box
      (ORC-646). It is the first child of a `FramedBox` or of a
      `ui-cut-box`, and the framed box then makes room for it. `at` is its
      middle in percent of the box, `turn` its angle in degrees, `up` the
      space above the edge in px, and `width` its width in px. With `flat`
      it lies in the flow with no turn, for a picture of the tape. With `side` it goes
      down the left edge of a `relative` box, 20px wide (ORC-652). It takes no clicks, and a screen
      reader does not see it. `tapeStyle(pattern, color)` gives the CSS
      variables of a tape, for the `style` of the box or of an element
      around it. The names of the patterns are in `TAPE_PATTERNS`, and
      those of the colors in `ACCENT_COLORS`. The keys of both are in the
      records of characters, so they do not change. Styles: `src/tape.css`.
    - `accentStyle(color)` gives the CSS variables of an accent color with
      no tape, for a part outside the element of `tapeStyle`: the `style`
      of a `Dialog`. The class `ui-highlighter` on an element with
      `--paper-raised` behind it puts the highlighter behind its text. Styles:
      `src/highlighter.css`.
    - `Sticker`: a pixel icon as a die-cut sticker, with a dark outline and
      a white edge that follow its shape (ORC-645). `icon` is a
      `PixelIconName`, `color` a key of `ACCENT_COLORS`, `size` 24, 48 or
      72, and `turn` its angle in degrees. It has `aria-hidden`: put a text
      beside it when it has a meaning. `className` is for layout, and for
      the class `ui-slap`: a sticker with it lands with a short slap when it
      mounts. Styles: `src/sticker.css`.
    - `AccentSwatch`: a 24px dot in the sticker color of an accent `color`,
      with its outline, for a pick of the color (ORC-651). It has
      `aria-hidden`: the option has the name of the color. Styles:
      `src/sticker.css`.
    - `Photo`: an instant photo, 128px wide, with a `caption` of one line
      (ORC-650). It shows after its `image` loads, so an image that does
      not load gives no empty frame. `taped` puts a strip of tape over its
      top edge, and `style` takes the variables of `tapeStyle`. `size="small"`
      is 66px wide with no caption, and `fallback` shows in place of an image
      that does not load (ORC-652). It has
      `aria-hidden`. Styles: `src/photo.css`.
    - `Label`: a label in the label style (Inter caps, 10.5px, muted).
    - `FramedBox`: content in a box, with the label under it on a
      hairline. With `labelId`, the box is not a group, and the caller
      makes a value in it a group with `aria-labelledby={labelId}`.
      `action` is a small control at the end of the label row, for
      example a button that opens more. It is not a part of the box's
      name, so give it its own name. `lead` is a small control at the
      start of the label row (ORC-474).
    - `SmallBox`: a small `value` in a cell, with the label beside it.
      `className` adds classes to the box.
    - `StatBox`: a box with its label, a large `value` and an `oval` that
      hangs from the bottom edge. The label names the oval and the value
      together, the oval first. `name` names them when the label is short.
    - `toggle` (`BoxToggleProps`) on `SmallBox` or `StatBox` makes the
      whole box one bare `Toggle`, with the props of a Toggle: `pressed`,
      `onPressedChange`, `aria-label`, and the pointer and focus events.
      The box keeps its look and its size. Under a mouse and with the
      keyboard focus it has an inset ring. A small box is named by its
      label, and its value shows the state, so give a mark in the value
      `aria-hidden`. A stat box is named by `aria-label`, else by `name`
      or the label. The oval and the value describe it, and then its own
      `aria-describedby`. A pressed stat box has the inset ring and an ink
      label.
    - `ShadedPanel`: a shaded area that groups boxes.
    - `SectionRule`: a section title on a rule, a heading of `level` 2
      (or 3, 4 or 5). With `id`, a section or a table can take its name from
      the title (`aria-labelledby`).
    - `SlotCircles`: `count` plain circles; the first `marked` fill solid
      in `color` ("ink", "success", "caution" or "info"). A `marked` above
      `count` marks them all. `mark="scribble"` keeps a marked circle empty,
      with a muted outline and a scribble over it (ORC-647), in the
      accent color of `accentStyle` or `tapeStyle`, else in ink. `size="small"`
      draws 12px circles closer together. `shape="diamond"` draws each
      circle as a diamond of the same size, with the same rules, to set
      one group apart from others. Without `onChange` it takes no clicks,
      and it is an image named "{label}: {marked} of {count}", or as
      the owner's `countName` says. With
      `onChange(marked)`, the user changes it by the rule "one more, one
      less": a click on an empty circle gives `marked + 1`, and a click on
      a marked circle gives `marked - 1`. The owner sets the new `marked`.
      Its circles are drawn at 17px (15px without `onChange`), each with a
      tap area of 28px by default, and under a mouse the circle that a
      click changes shows a light fill. The CSS variable `--circle-tap` on
      `.ui-slot-circles` is the public hook for the tap size. Set it on the
      `.ui-slot-circles` element with a utility, for example from an
      ancestor with `[&_.ui-slot-circles]:[--circle-tap:40px]`. A value on
      the ancestor alone has no effect, because the element declares its
      own value. The drawing stays its size, and the group keeps the tap
      areas out of the line height. The group is a slider and one Tab
      stop: Right
      and Up give one more, Left and Down one less, and nothing goes past
      0 or `count`. A screen reader reads "{label}, {valueText}" and the
      new value after a change. `valueText(marked, count)` gives the
      state, "{marked} of {count}" by default; the app passes "2 of 4
      spent". A click keeps the focus on the group.
      `orientation="vertical"` puts the circles in a column, the first at
      the top, with the same keys. With `onChange`, `copy` makes a copy of
      a group that is a Tab stop in another place: it is hidden from a
      screen reader and is not a Tab stop, and a click changes it and does
      not move the focus.
    - `CurrentMax`: `current`, then "/ `max`" at the same size in the
      muted ink. With `reserve`, for example the largest value, the current
      value keeps the width of that text, at its right end, so the pair
      does not move when the value changes.
  - `StuckNote`: a tilted yellow note above its box (`children`), for
    something the user must act on. A button or link in `note` is its
    action. The note overlaps only the box's top edge. It sets the box's top
    padding to 10px, so it never covers the box's content. Do not set the
    box's top padding with a utility class: a utility beats the package's
    10px. With no `note`, the note does not show. The box keeps its place
    and its 10px top padding, so it is not mounted again when a note comes
    or goes.
    `packages/app/e2e/stuck-note.spec.ts` measures this in a browser.
  - `NoteLine`: a flat yellow line of text in the flow of a form, for
    something the user can act on there, such as a suggestion. It is not
    tilted and has no shadow. `action` (`label`, `onClick`, and `name`
    when the label alone does not say what it acts on) adds a link button
    at the end of the line. Styles: `src/paper.css`.
  - `UseBubble`: the outline around something with limited uses: a
    `title`, its text, a `tag` in the top right, and one circle for each
    of its `uses`, or a `pool` with a large left / max. It is a group
    named by its title. `spent` gives the spent uses; a count above the
    uses reads as all spent. With every use spent, the outline is dashed
    and the text is muted. Without `onSpentChange`, it shows the spent
    uses and takes no clicks. With `onSpentChange(spent)`, the owner
    stores the count and sets the new `spent`: the circles are
    `SlotCircles` with the scribble mark and the rule "one more, one less",
    one Tab stop that a screen reader reads as "{title}, 2 of 3 spent", or
    with a `unit` "{title}, 1 of 3 {unit} left"; a
    pool gets a minus button ("Spend 1 {title}") and a plus button
    ("Regain 1 {title}"), and a click on its number, named "{title}, 5 of
    7 left" or with a `unit` "{title}, 5 of 7 {unit} left" in lower case
    (ORC-481), opens a `SmallPopup`
    with an `AmountField` and Spend, Regain and Set to (ORC-573). Spend and
    Regain stop at 0 and at the maximum, and Set to gives the uses left. The number is a
    `CurrentMax` that keeps the width of its largest value, so the pool
    keeps its size. With neither `uses` nor `pool`, the bubble has no
    circles. The resource parts (ORC-469): `mark` (small caps after the
    name, not part of the group name), `die` (a small square mark after
    the circles, "d10"), `unit` (small caps under the number of a pool;
    circles show no unit; with a `unit`, a count that takes no clicks reads
    "{title}, 2 of 3 {unit} left" too, for circles and for a pool), `facts` (`UseBubbleFact[]`, each `{ label,
    value }`, one line under the text), `unlimited` (the word "Unlimited"
    in place of the count; never spent), `tag` as a list (joined with
    commas: "Short rest: +4, Long rest"), and `action` (a control under
    the tag, for example the `CostButton` of a feature with free uses and
    a cost). With `onOpenChange` (ORC-473), a `ChevronButton` before the
    title closes and opens the bubble, and the text starts below the name;
    a closed bubble (`open` false) keeps its name, mark, count, die, tag
    and action, and hides its text, facts and unit. With `closedHidesTag`,
    as for a resource, a closed bubble hides its tag too. Styles:
    `src/paper.css` and `src/resource.css`.
  - `FactLine`: the facts of a `UseBubble` alone (ORC-543), for an entry
    with no uses. It takes `facts`.
  - `UseCount`: the count of a `UseBubble` with no outline, for one line
    of a list (ORC-561). It takes a `title`, `uses`, `spent`, a `unit`
    (lower case, for the reading of the circles and the name of the
    number: "{title}, 5 of 7 {unit} left"), `maxCircles` (`MAX_CIRCLES`
    by default) and `onSpentChange`. Up to `maxCircles` uses, it shows the
    circles of `UseBubble`, with the same names and keys. More uses show
    the uses left in a pill, named "{title}, 5 of 7 {unit} left". With
    `onSpentChange`, a click on the pill opens the popup of a pool with
    Spend, Regain and Set to. The pill has no minus and no plus. With no use
    left, the pill is dashed and muted. Styles: `src/paper.css`.
  - `MAX_CIRCLES`: 8, the count rule of the use bubble. A count of this
    many uses or fewer shows circles; a larger count shows a pool. Use it
    to choose between the `uses` and the `pool` of a `UseBubble`.
  - `ResourceGroup`, `ResourceOption` and `CostButton`: the resource
    control (ORC-469). `ResourceGroup` takes the props of a `UseBubble`
    and `options`, and shows the options below the bubble on a blue line
    at the left. With no use left, the bubble and the line are dashed.
    `ResourceOption` is an option as a normal entry: `name` in bold,
    `mark`, its text (`children`) and its `cost` at the right, so the cost
    buttons of a group are in one column. When the group (a
    `ResourceGroup` or a `GroupPart`) is 380px wide or less, the cost
    stays at the right of the name and the text below uses the full width
    (ORC-672).
    An option with free uses is a
    `UseBubble` with its `CostButton` as `action`. `CostButton` takes the
    option `name`, a `cost` (a number, or `"choose"`), the count `left`
    (a number, or `"unlimited"`), a `unit` (`{ one, many }`, "use" and
    "uses" by default), an optional `label` in place of its text, and
    `onSpend(amount)`. Its text is "1 point" or "3 points", and its name
    is "{name}: spend 3 points, 5 left" (no count left for `"unlimited"`).
    When less than the cost is left, it is disabled, has the description
    "Not enough {many}" (ORC-481), and keeps its place, the focus and its
    place in the Tab order; for `"unlimited"` it is never disabled.
    `reason` is for a cost with one more rule than its count: a sentence
    disables the button and shows in a tooltip, as with a `ReasonButton`
    (ORC-666).
    `opens` is for a fixed cost whose click opens a dialog and spends
    nothing yet (ORC-660): with "choose a color" the name is "{name}:
    choose a color, 3 points, 5 left", and the button has
    `aria-haspopup="dialog"`. The visible text stays.
    A chosen cost shows "Spend {many}…", for example "Spend ki points…"
    (ORC-573) (name "{name}: spend {many}, 5 left",
    with no count left for `"unlimited"`). When nothing is left, it is
    disabled and has the description "Not enough {many}". It opens
    a `SmallPopup` with a `NumberField` ("{Many} to spend", 1 at first,
    from 1 to the count left) and Spend. Enter spends too, a number above
    the count left spends the count left, and with no number a note says
    so. The popup closes after Spend.
    `ResourceGroup` and `ResourceOption` take `open` and `onOpenChange`
    as `UseBubble` does (ORC-473): a closed group shows its closed bubble
    and no options, and a closed option is one line (name, mark and
    cost). With `sticky`, the head of a `ResourceGroup` sticks to the top
    of the box that scrolls it, on `--ui-sticky-fill` (the raised paper by
    default), while its options move below it.
  - `CostMenu`: a cost button that opens a menu (ORC-470), for example
    the sizes of charge that an option can spend. It has the look of
    `CostButton` and the menu of `SplitButton`, which opens under it at
    its end. It takes the option `name`, a `label` (the text, and the
    title of the menu), an optional `icon`, `items` (the
    `SplitButtonItem` of `SplitButton`), `onPick(value)` and `disabled`.
    Its name, and the name of its menu, is "{name}: {label}" with the
    label in lower case. It is not a split button: it has no default
    item.
  - `Shell`, `FlagTabs` and `FlagTab`: the binder shell with its margin rail
    and flag tabs. `FlagTab` takes the link element as `render`, so the app
    gives it its router's link. `short` is the label of a tab on a narrow
    page, and the children are then the full label as a string. `Shell`
    takes the `width` of the page (`PageWidth`): `"text"` (720px),
    `"standard"` (960px) or `"full"` (the page column, 1200px at most).
    The page sits at the left of the column (ORC-428). `dots` puts the dots
    of a notebook page on the page column (ORC-644). The first Tab stop
    of the shell is the button "Skip to the page". It shows only with the
    focus, and it puts the focus on the page (ORC-489).
  - `ShellMargin`: puts its children in the rail of the `Shell`, under the
    tabs, from a part of the page (ORC-650). At 680px and below they do not
    show.
  - `SkipButton`: a button that shows only while it has the focus, and that
    puts the focus past a part of the page with `onSkip`. The shell uses it
    for "Skip to the page". With `local`, it is under the start of its
    parent, which has `position: relative`, and out of the flow: "Skip to
    Next" after the title of a builder step (ORC-504).
  - `Tabs`: flag tabs that switch panels. It takes a `label` and `tabs`, each
    `{ value, label, color, content }`. The first tab is open at first, or the
    owner holds the open tab with `value` and `onValueChange` (ORC-662). The
    tab row sticks to the top of the page, and after a switch with the row
    stuck, the page scrolls back so the new panel starts under the row.
    Left and Right, Home and End move between the tabs. The root holds the
    height of the tab row as `--ui-tabs-height` (ORC-481), so a part of a
    panel can stick below the row with `top: var(--ui-tabs-height, 0px)`.
    Styles: `src/tabs.css`.
  - `useHeightVar(measured, holder, name)`: sets the CSS variable `name` on
    the `holder` element to the height of the `measured` element in px, and
    keeps it current with a ResizeObserver (ORC-481). A part that sticks
    below a stuck row reads it as its `top`.
  - `TabRow` and `tabRowOpenId`: tab names in small capitals on a rule
    (ORC-472). The open tab has an ink line below it, or with
    `line="tape"` a 10px strip of the tape of `tapeStyle` (ORC-646). `TabRow` takes a
    `label` (the name of the tab list), `tabs` (`TabRowTab[]`, each
    `{ id, label }`), the open tab's `value`, `onChange(id)`, and the
    `panelId` of the owner's panel, which each tab controls. The owner
    gives the panel `role="tabpanel"`, `tabIndex={0}` and
    `aria-labelledby={tabRowOpenId(panelId)}`, a hidden copy of the open
    tab's name. The row is one line: a ResizeObserver measures it, and
    when the tabs do not fit, the last place is a More tabs button (a tab
    with `aria-haspopup="menu"`, text and name "More tabs") with a menu of
    the other tabs in row order, as radio items. When the open tab is in
    the menu, the More tabs button is the open tab and shows its name. A
    long menu scrolls. The text of a name is cut at 128px with three dots,
    but a tab with `full` keeps its whole name, at most the width of the
    row (ORC-662). The title and the accessible name are the full name.
    Left and Right, Home and End move the focus between the tabs and the
    More tabs button; Enter or Space opens a tab or the menu. With no
    layout (a width of 0, as in jsdom), the row shows all the tabs. `end`
    is a small control after the tabs on the same rule, for example a
    button that adds a tab (ORC-475). It is not in the tab list, so it is
    a Tab stop of its own, and the tabs fit in the room before it. A
    `variant="bare"` Button in `end` has the look of a tab name: muted,
    ink on hover. For a drawing of a row with no controls, use its classes
    with `data-open` on the open tab (ORC-651). Styles: `src/tab-row.css`.
  - `GroupPart`: a `heading` in bold with its `children` below it on a
    grey line at the left (ORC-472). It is a group named by its heading,
    and shows no count. With `open` and `onOpenChange` (ORC-473) a chevron
    before the heading closes it, and a closed group shows only its
    heading; `name` names the chevron when the heading is not a string.
    `sticky` sticks the heading as on `ResourceGroup`. Styles:
    `src/resource.css`.
  - `ChevronButton`, `ClosingName`, `chevronName` and `ClosesProps`: the
    chevron that closes and opens a row (ORC-473). `ChevronButton` is one
    bare button with the chevron and the visible name (`children`), so a
    click on the name does the same and it is one Tab stop. It takes the
    row `name`, `open` and `onOpenChange(open)`. Its accessible name is
    "{name}, open" or "{name}, closed" (`chevronName`). The chevron points
    right when closed and down when open. With `opensUp`, for a row that
    opens above its button, it points up when closed. `ClosingName` puts its children
    in a `ChevronButton` when it has `onOpenChange`, else shows them as
    they are. `ClosesProps` is `{ open?, onOpenChange?, onOpenPopup? }`.
    With `onOpenPopup` (ORC-562), on `UseBubble`, `ResourceGroup` and
    `GroupPart` too, the name is a button of its own that opens a dialog
    (`aria-haspopup="dialog"`), beside a button with the chevron alone,
    which keeps the name "{name}, open" or "{name}, closed". On a screen
    with no hover the name has a dotted line under it. The class
    `ui-touch-underline` gives this line to a `Button`, and
    `ui-touch-underline-open` to a `Token` with `onOpen` or `popup`. Three classes
    let an app row match these rows: in an element with `data-closes`,
    `ui-closes-text` indents the text under the name past the chevron, and
    `ui-sticky` sticks a heading as `sticky` does, on `--ui-sticky-fill`.
    `ui-name-line` around a `ClosingName` and a mark puts the two on one
    baseline, at the first line of a name that wraps (ORC-672).
    Styles: `src/resource.css`.
  - `MoveList`, `MoveListItem`, `MoveListMove` and `MoveListProps`: a
    list of rows that move (ORC-474). `MoveList` takes a `label` (the
    name of the list), `items` (`MoveListItem[]`, each `{ id, name,
    content, below? }`) and `onMove(move)`, where `move` is `{ id, from,
    to, by }` and `by` is "drag" or "arrow"; the owner puts the row at
    its new place, and writes a status text. Each row has a grip, its
    `content`, and an up and a down button named "Move {name} up" and
    "Move {name} down". The arrow of a row at an end is disabled. After a
    move with an arrow, the focus stays on that arrow of the row, or goes
    to the other arrow when the move disabled it. The grip is not a Tab
    stop. The drag uses pointer events on the grip with pointer capture
    and `touch-action: none`, with no HTML drag and drop: a line shows
    where the row goes, the drop moves it, Escape and a pointer cancel
    put it back, and near the top or bottom edge the box that scrolls the
    list scrolls. `below` shows under the row and moves with it, for
    example a `MoveList` of its parts on a line at the left. Styles:
    `src/move-list.css`.
  - `LetterMark`: one or two letters (`letter`, for example "QS") in a
    small square with an ink outline, after a name (ORC-472). Its title
    and its accessible name are the `label` ("Quick step"); a screen
    reader does not read the letters. It fits the `mark` slot of
    `ResourceOption` and `UseBubble`, where its letters are on the baseline
    of the name (ORC-672). Styles: `src/resource.css`.
  - `Table`: a real table of `rows` (any type) with column headings, and
    the first cell of each row as the row heading. Name it with
    `aria-label` or `aria-labelledby`. Each of its `columns`
    (`TableColumn`) has a `key`, a `heading` and `cell(row)`, which can
    give any element, for example a link or a mark with a text for a
    screen reader. `rowKey(row)` gives each row a key. A column with
    `sortable` has a plain button as its heading. The table does not sort:
    the owner gives the rows in their order and the current `sort`
    (`TableSort`: `column` and `direction`, "ascending" or "descending").
    The sorted column has `aria-sort` and the `up` or `down` icon; each
    heading that sorts keeps a place for the icon, so it does not move. A
    click calls `onSort` with the next sort: the reverse direction for the
    sorted column, else ascending. `align="end"` puts a column at the
    right, with tabular digits. `group` is a heading above the column and
    the columns next to it with the same group; a column with no group has
    its heading over the two heading rows. `hideNarrow` hides a column
    while the box of the table is narrower than 560px (a container query);
    do not hide the first column or a column in a group. With `scroll`, the
    table scrolls sideways in its box and the page does not, the cells do
    not wrap, and the first column stays in place. The box is then a
    region with the name of the table, and takes the focus, so the arrow
    keys scroll it. With `stickyHead`, the heading row stays at the top of
    the page while the page scrolls, for a long table; not with `scroll`
    (its box is the scroll container) and not with group headings. A column
    with `nowrap` keeps its heading and its cells on one line. A column with
    `fit` is as wide as its content and does not wrap: for a box or an
    action at the end of a row, so a column of text gets the free width.
    `width` is the width of a column as a CSS length, for a column whose
    content changes while the other columns must stay in place. The box takes
    the width of its column, not of the table. `className` is for layout.
    The box has the class `ui-table-box`, so an owner can give each table
    in a part of its page one layout, for example a maximum width. Styles:
    `src/table.css`.
  - `StepRail`: the steps of a free stepper, as one row across the top: a
    `<nav>` named `label` ("Steps" by default) with a list of buttons. Each
    of its `steps` (`RailStep`: `value`, `label`, `left`, `over`,
    `dimmed`) shows its number and its label. The step with the value
    `current` has a strong underline and `aria-current="step"`. A click
    calls `onStepChange` with the value. `left` above 0 shows the number as
    a small tilted yellow note, and `over` above 0 shows a red "Remove 1". The
    marks are hidden from a screen reader, and the name of the button has
    them in words: "Class, choose 2", "Class, remove 1"
    (`railMarkWords`). A
    `dimmed` step has nothing to pick: its number and label have a lighter
    color that keeps 4.5 : 1, and it still opens. Each step keeps the place
    of its mark, also with no mark. The row does not wrap: when it is wider than its
    column, it scrolls sideways, and the current step scrolls into view
    in the row (the page does not scroll). Each side with more steps past
    it then has the scroll cue (`useScrollFade` on the inline axis,
    ORC-504). Styles: `src/rail.css`.
  - `LeftMark`: the mark of a selection at the right of its heading.
    `left` above 0 gives "Choose 2" as a small tilted yellow note, below 0 gives
    "Remove 1" as a red one, and 0 gives the check icon and "Done" in
    muted text; with `success`, "Done" is green and semibold, for a
    selection that the user completes in a popup, with nothing left to
    pick. Each mark is in the same box, of a fixed height and a
    minimum width, so the heading does not move or change its size when
    the mark changes. Put it last in a heading that is a flex row. Its
    text is a part of the heading text: end the name with a comma that does
    not show and stays in the line (not `sr-only`, which a browser reads
    with a space before it), so a screen reader reads "Languages, Choose 2".
    Styles: `src/rail.css`.
  - `leftMarkText`: the words of a `LeftMark` as a string: "Choose 2",
    "Remove 1" or "Done". Use it where the words show without the mark,
    for example in a live region.
  - `NoteCount`: an inline count that is only a mark, as on a step
    button: the small tilted yellow note, or with `tone="failed"` a red
    one. It is hidden from a screen reader, so give the count in words
    too, for example in the name of the button. Styles: `src/paper.css`.
  - `AlertNotes` and `AlertNote`: flat notes at the top of the page column.
    `dismissName` names the dismiss button of an info note, "Dismiss" by
    default.
  - `Toast`: sticky notes at the top centre of the screen, 16px
    below the top edge and the safe area, in a portal at the end of the
    body. It takes no space in the page, so a text that comes and goes
    moves nothing. It shows one `status` text on a blue note,
    and above it one yellow `note` (`ToastNote`: `text`, and `dismiss` with
    `name` and `onClick` for an X that closes it, or an `action` with
    `label`, an optional `name` and `onClick` for a ghost `Button` that does
    something else, for example "Try again", or the two together, for
    example "Undo" and an X). Give a new `statusKey` with each
    text, also the same text: the toast shows it again and starts the
    time again. The text hides after `duration` (`TOAST_DURATION`, 6000
    ms), with a short fade; "" hides it at once. Only its buttons take
    taps: a tap on the text or the note goes to the page under it
    (ORC-486). It does not hide while the pointer is on a button of the
    toast or the focus is in it; the time starts again when they leave.
    After a click on a button of the toast, a pointer that has not moved
    does not hold it.
    The note stays until the owner takes it away. After a click on
    a button of the note, the focus goes back to where it was before it went
    into the toast. When the action removed that element, the focus goes
    to `fallbackFocus`, a ref to an element that stays, for example the
    heading of the page with `tabIndex={-1}`. The status and the note are polite live regions
    (`role="status"` with `aria-live`, so a modal dialog does not hide
    them from a screen reader) that are always in the page; `noteName`
    names the note region. `secondNote`, with `secondNoteName`, is a second
    note between the first one and the status, for an action that gives two
    notes (ORC-663). The status has the same X ("Dismiss the message")
    at the middle of its right side, out of the live region: it hides the text at once,
    and the focus goes back as after a click on the note. The status can
    have one `action` (`ToastAction`, as the note's action), for example
    "Undo": a `Button` before the X, out of the live region, that
    comes and goes with the text. After its click the focus goes back as
    after the X. Give a new `statusKey` with the text that the action
    gives. `tone="error"`
    (`ToastTone`) shows a refusal on a red note. Each note is 640px wide, or
    the screen less a 16px gutter on each side, and 80px high or more
    (ORC-578). A long text wraps. It is above a modal dialog and under a
    small popup or a menu, but a refusal (`tone="error"`) is above them,
    because it comes from a popup that is still open. With
    `prefers-reduced-motion: reduce` it does
    not fade or move. Tests find the status by `[data-toast-status]`, and
    its tone by `data-tone="error"` on that element. Styles:
    `src/toast.css`.
  - `useThemePreference()`, `themeHeadScript` and `THEME_STORAGE_KEY`.
    The preference is a stored value (below).
  - `storedValue(key, { parse, serialize, fallback })`: a value of this
    browser in one `localStorage` key, for example the theme or a fold
    that stays on the device. Make one at the top level of a module. It
    has `read()`, `write(value)` and `subscribe(listener)`. `parse` gets
    the stored text, or `null`, and gives the value; `serialize` gives the
    text, or `null` to remove the key. Use a string, a number or a boolean
    as the value. When the storage cannot be read, `read()` gives
    `fallback`. When a write fails, the value stays in memory, and
    `read()` gives it until a write works or another tab changes the key.
    A change of the key in another tab tells the listeners.
  - `useStoredValue(store, serverValue)`: `[value, setValue]` of a stored
    value for a component.
  - `useScrollFade(scroller, axis?)` and `scrollEdges(element, axis)`:
    the scroll cue (ORC-512). The hook keeps `data-fade-start` and
    `data-fade-end` on the element of the `scroller` ref while it has more
    content past that edge on `axis` (`"block"`, the default, or
    `"inline"`). Give the element the class `ui-scroll-fade`, and
    `data-axis="inline"` for the inline axis: each such edge then has a
    35% ink shade that fades out over about 12px, an inset shadow under the
    content. The element must be there for the life of the component: the
    hook does not follow a ref whose element changes. `ListModal` uses
    the block axis, and `StepRail` the inline axis (ORC-504). Styles:
    `src/scroll-fade.css`.
  - `useRefocus(container, selector, fallback)`: for a list whose item
    goes away on a click, such as a picked row. Call its result with the
    clicked element before the change. After the render, the element of
    `selector` at the same place gets the focus, or the last one, or
    `fallback()` when none is left.
- `./gallery`: `Gallery`, a page that shows each component in its states,
  with sample data that has no 5e words (ORC-417). The app shows it at
  `/dev/ui`. The sections are in `src/gallery/`: `theme.tsx`, `controls/`
  and `surfaces/`. A section is a `GallerySection` (`src/gallery/parts.tsx`)
  and names in `shows` each export that it shows. When you add a component
  or a state of one, add it to a section: `src/gallery/gallery.test.tsx`
  fails for a component with no section. Use the page to try a control by
  hand and to take a screenshot of a control alone.
  - `Gallery({ sections? })`: `sections` are sections of the app. They
    come after the sections of the package (ORC-555). The package cannot
    import the parts of the app, thus the app gives them. The sections
    of the app can have 5e words. The sections of the package stay free
    of them.
  - `GallerySection`: the type of a section: `id`, the anchor of the
    section; `title`; `shows`, the names of the parts that it shows; and
    `Body`, the component that draws it.
  - `Example({ label, children, className? })`: one state of a part, with
    a small label above it, for example "Disabled".
  - `Examples({ children, stack? })`: the examples of a section in a row
    that wraps. `stack` puts them in a column, for wide examples.
- `./testing`: test helpers for Vitest with Testing Library. An app that
  uses them installs `@testing-library/react` (an optional peer).
  - `answerConfirmDialog(answer)`: waits for the confirm dialog, clicks
    the button named `answer` (the action, or "Cancel"), waits for the
    dialog to close, and returns its question.
  - `pickOption(control, name)`: picks the option, menu item or radio
    item `name` (a string or a RegExp) in a Select, Combobox,
    Autocomplete or Menu.
    `control` is the combobox or the menu button. In a text field it types
    a string name first, so that the list filters to it.
  - `optionNames(control)`: opens the list, returns the names of its
    options, menu items or radio items, and closes it.
  - `pickFromPicker(button, names)`: clicks `button`, picks each of
    `names` (one name or a list, strings or RegExps) in the ListModal that
    opens, then clicks Done if the modal is still open, and waits for it
    to close. In a list with search, it types each string name first. For
    a list that closes on a click, give one name.
  - `removeToken(scope, name)`: clicks "Remove {name}" in `scope`, and
    waits for the token to go.
  - `notBusy()`: waits until no element of the page is `aria-busy`, so
    the work that a click started has shown. `pickFromPicker` and
    `removeToken` wait for it at their end.
  - `cssVariables(css, selector)`, `modeVariables(css)`,
    `tokenColor(tokens, name)`, `hexColor(value)`, `mixedColor(a, p, b)` and `contrast(a, b)`: the color tokens of a CSS
    file with its light and dark blocks, and the contrast math, for a test
    of the colors of an app. `src/theme.test.ts` uses them too.
- `./testing/playwright`: `pickOption(control, name)`,
  `pickFromPicker(button, names)`, `removeToken(scope, name)` and
  `notBusy(page)` for
  Playwright, as above, where `control`, `button` and `scope` are
  locators. In a text field or a search field, a RegExp name clears the
  field first. An app that uses it installs `@playwright/test` (an
  optional peer). `packages/app/e2e/picker.spec.ts` runs the picker
  controls and these helpers in a browser.

## Rules

- No 5e words. The package never imports `@orc-alchemy/engine` or app state.
- Apps import controls from this package, never from `@base-ui/react`.
- When you add a text color token, add its pairs to `src/theme.test.ts`.
