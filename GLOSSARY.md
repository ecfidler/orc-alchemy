# Orc Alchemy

The domain language of the Alchemy 5e app and the packages around it. It names
the concepts that the code, the docs and the Linear issues share.

## Language

**Pubdoor-ts**:
The TypeScript rules engine of the project, in `packages/engine`
(`@orc-alchemy/engine`). It runs the 2014 and the 2024 rules, and the app
uses only this engine. "Pubdoor" with no other context most likely means
Pubdoor-ts (Ethan's decision, ORC-628).
_Avoid_: The new engine, the 2024 engine (as the name of the whole engine;
"the 2024 rules of Pubdoor-ts" is fine), the TypeScript engine

**Pubdoor-clj**:
The old Clojure rules engine of Dungeon Master's Vault, in the fork
`ecfidler/orcpub`. Its npm package is `@pubdoor/dmv`, and the fork's branch
and release tags have the name `pubdoor`. The app does not use it (ORC-243).
Texts from before 2026-12-27 call it "PubDoor", "the old engine" or "the
compiled engine".
_Avoid_: PubDoor, the old engine, the compiled engine

**Preference**:
A choice that changes how the app looks or works for the user, for example the
theme (Light, Dark or Match System). A preference never changes a character or
content record and is never exported; once Demiplane exists, it syncs with the
user's account.
_Avoid_: Setting, option, config

**Stuck note**:
A note attached to one place on a page, such as a box on the sheet or a step
in the builder, that marks something the user must act on there. It never
hides what it marks.
_Avoid_: Sticky, callout, badge

**Alert note**:
A note at the top of a page about the app's state as a whole, for example
that saving failed or that data is not being saved.
_Avoid_: Banner, toast, callout

**Use bubble**:
The frame around a feature with limited uses, which shows its uses and the
rest that restores them. The user spends a use and gets it back there. A
resource has the same frame, with its options below it.
_Avoid_: Pill, chip, tracker, spent-ability bubble

**Uses**:
How many times a feature or an item can be used before a rest restores
it: an amount and a rest. The amount is fixed, it scales with the
character, or it comes from a table by level. In place of a rest, the uses
can come back at dawn or each turn. The uses of an item can also come back
after a time that only a text names, for example "7 days".
_Avoid_: Charges (a unit name only), frequency (the stored key only),
limited uses
"Uses" is the count term. For what a feature or an item does on the
sheet as a whole, see **Interactivity**.

**Interactivity**:
What a feature, a trait or a magic item does on the sheet: its count of
uses, its pool, its recharge and its cost controls. The homebrew forms,
My Content, the Review interactivity page and the import log say
"Interactivity". "Use" stays the unit of a count: "3 uses", "1 use
spent", and the use bubbles (Ethan's decision, ORC-547).
_Avoid_: Uses (as the name of the whole functionality), functionality,
abilities (only the page "Review abilities: Magic items" says this)

**Unit name**:
The name of one unit of a count, for example "charge", "bead" or "ki
point". A resource and the uses of an item can have one. With no unit
name, the unit is "use".
_Avoid_: Charge type, currency

**Plain use**:
A feature with only uses: an amount and one recharge, and no options. It
shows as a use bubble. Lay on Hands is a plain use.
_Avoid_: Simple use, basic use, counter

**Resource**:
A count or a pool of a class or a subclass, together with the options that
spend from it, for example Ki or Channel Divinity. It has a name for one
unit, an amount and rest rules, and it can have a die and facts.
On the sheet it is a group with a count.
_Avoid_: Pool (a pool is a count above 8), tracker, class resource, counter

**Fact**:
A label with a value that a feature or a resource gives this character, for
example "Extra damage 6d6" or "Max CR 1/2". It changes with the level,
a number or a pick of the character. A value that never changes is in the
text.
_Avoid_: Stat, detail, property

**Cost**:
What a feature spends when the player uses it: a number of units of a
resource, a number that the player chooses, or a spell slot. A feature
that spends from a resource is an option of that resource. A cost is
optional.
_Avoid_: Price, charge, spend (as a noun)

**Shared count**:
One count that two resources of one character use, for example the Channel
Divinity of a cleric and paladin. Its amount is the larger of the two.
_Avoid_: Shared pool, merged uses

**Feature entry**:
One feature in the Features & traits box of the sheet: its name, its text,
and its uses when it has them. The short form "entry" is permitted where
the Compendium is not the subject.
_Avoid_: Card, row, item, trait (a trait is one kind of feature)

**Feature source**:
The class, subclass, race, background, feat or item that gives a feature
to a character. A feature with none of these has the source Other. The source
of a Compendium item is a different thing: the SRD or a pack.
_Avoid_: Origin, source (alone), parent

**Feature type**:
Action, bonus action or reaction. A feature can have no type. The homebrew
forms set it in the Type field.
_Avoid_: Kind, category (a category belongs to a 2024 feat), action type

**Group**:
One heading in the Features & traits box with the options of one ability
below it. A resource makes a group. Two or more picks of one selection
make a group. A feat with more than one part is not a group.
_Avoid_: Section (a section is a heading of the All tab), folder, cluster

**Option**:
On the sheet, a feature entry in a group, for example Turn Undead below
Channel Divinity, or one named ability below the count of an item, for
example Fireball below Staff of Fire. It can have a cost. The builder and
the engine use the word for one choice of a selection. On the sheet, such
a choice is a pick.
_Avoid_: Sub-feature, child, ability

**Section**:
One of the six headings of the All tab of the Features & traits box:
Resources, Items, Actions, Bonus Actions, Reactions, and Features, Traits,
and Feats.
_Avoid_: Group, category, list

**App tab**:
A tab of the Features & traits box that the app makes: All, one tab for
each class, Race, Background, Feats, Items and Other. The user can hide one, but
cannot rename or delete it. While the character is in a form, the form has an
app tab too, which the user cannot hide.
_Avoid_: Default tab, system tab, built-in tab

**User tab**:
A tab of the Features & traits box that the user makes and names. It holds
copies of entries, which stay in their app tabs.
_Avoid_: Custom tab, favorite, folder

**Tab item**:
What a tab of the Features & traits box lists and what the user moves as
one thing: a feature entry with no group, a group with its options, or a
resource with its options.
_Avoid_: Item (an item is a thing in the Inventory), row, block

**Organization**:
The changes that the user makes to the tabs of the Features & traits box
of one character: the order, the user tabs and the hidden app tabs. A
character with no organization has the layout of the app.
_Avoid_: Layout (the layout of the app is the default), customization,
arrangement

**Suggested interactivity**:
Uses, a type, a resource or a cost that the app reads from the text of a
feature. The user saves them or skips them; the app never saves them
without the user.
_Avoid_: Suggested uses (the name before ORC-547), auto uses, detected
uses, guess

**Review interactivity**:
The page for one pack that lists its features with suggested
interactivity, where the user saves or skips them. Its address is
`/content/review-interactivity/<pack>`.
_Avoid_: Review uses (the name before ORC-547), uses wizard, bulk edit

**Modifier**:
One group on a homebrew form that changes what the item gives, for example
Damage Resistances or Skill Proficiencies. In the class and subclass forms,
a **level modifier** is one row that gives one thing at a level. An ability
modifier is the game value, not this term.
_Avoid_: Option, property, section

**Common modifier**:
A modifier that a homebrew form always shows. The user adds the other
modifiers from the "Add a modifier" list.
_Avoid_: Default modifier, basic field

**Picker**:
A form control for some items from a long list: an add button that opens a
list in a modal. The list stays open while the user picks. The pick that
gives the picker its maximum closes the list.
_Avoid_: Multi-select, chooser, dropdown

**Token**:
One pick on a form: a small box with the name and an X that removes it. A
color or size of the theme is a "theme token", not this term.
_Avoid_: Chip (a chip holds a level number), tag, pill

**Source tag**:
A small box that only shows where a value comes from, such as "+2 Race" in
an ability box of the builder. It has no X, and the user cannot remove it.
_Avoid_: Token (a token is a pick that the user can remove)

**Spells panel**:
The popup that opens from the Spellcasting section of the character sheet.
It shows the spells of the character with their text, and the user sets
prepared spells and marks spent slots there.
_Avoid_: Spellbook, spell list, spell sheet, spells modal

**Spellbook**:
The wizard's book of known spells, and nothing else. The Spells panel is
not a spellbook, and the known spells of another class are not one.
_Avoid_: Grimoire, spell list

**Play state**:
The part of a character that changes during play, for example prepared
spells, spent slots, hit points and spent uses. The builder does not set it.
The Sheet interactivity spec lists each part.
_Avoid_: Session state, tracker, live data

**Sheet change**:
A change to the play state that the user makes from the character sheet.
It saves at once.
_Avoid_: Edit (the builder edits), quick edit, sheet edit

**Spent slot**:
A spell slot that the character has used and that a rest gives back. A
circle with a scribble over it shows it, or a diamond for a Pact Magic slot.
_Avoid_: Used slot, expended slot, slots-used (the stored key only)

**Slot recovery**:
A feature that gives back spent slots at a short rest, up to a number of
slot levels, one time until it recharges: Arcane Recovery or Natural
Recovery.
_Avoid_: Slot regain, recharge (of a slot)

**Prepare count**:
The number of spells that a class has prepared and its limit, for example
"5 of 8 prepared".
_Avoid_: Prepared limit, spell count

**Always-prepared spell**:
A spell that a class has prepared with no choice, for example a domain or
oath spell. It is not in the prepare count.
_Avoid_: Domain spell (one kind only), free spell, bonus spell

**Cast note**:
A short note on a known spell that says how the character can cast it, for
example "at will" or "once per long rest".
_Avoid_: Qualifier (the stored key only), tag

**Cast**:
The action on a known spell that spends what the spell costs: a spell slot,
a use of a feature, or the two. A cast is a sheet change.
_Avoid_: Use (of a spell), fire, trigger

**Concentration mark**:
The record of the one spell that the character concentrates on. A cast or
the Concentrate button sets it. The user or a long rest removes it.
_Avoid_: Concentration flag, concentration tracker

**Short rest**:
The rest that gives back Pact Magic slots and the uses that recharge on a
short rest, and lets the character spend hit dice.
_Avoid_: Short break

**Long rest**:
The rest that gives back hit points, all spell slots, the uses that recharge
on a short or a long rest, and half of the hit dice.
_Avoid_: Sleep, full rest

**Dawn**:
The time when the uses with the stored unit `day` come back. It is not a
rest. It can come during a long rest.
_Avoid_: Sunrise, day, daily, each day

**Hit dice**:
The dice of a character, one for each level. The user spends a die to heal.
The record keeps the spent dice for each die size.
_Avoid_: HD, hit die pool

**Inspiration**:
The one mark that a character has or does not have. The user sets and
removes it on the sheet, and no rest changes it.
_Avoid_: Heroic inspiration (2024 only), Bardic Inspiration (a feature)

**Condition**:
One of the 14 conditions of the SRD that the user sets on the character, for
example Poisoned. Exhaustion is not a condition, but it is in the same box.
_Avoid_: Status effect, debuff, state

**Form**:
The creature that a character has become through Wild Shape, Polymorph, True
Polymorph, Shapechange or Animal Shapes, for example a Wolf. The play state
holds it, and a character has one form at most.
_Avoid_: Beast shape, transformation, wild shape (as a noun for the creature),
homebrew form (a page of My Content)

**Homebrew form**:
The page where the user makes or edits homebrew content, for example the
Monster form. The specs of the sheet never call it only "form".
_Avoid_: Editor, builder (the character builder)

**Wild Shape limits**:
What a druid circle changes about Wild Shape: the highest challenge rating by
druid level, and the Other forms, which are creatures that the circle adds,
for example the Air Elemental. The subclass of the homebrew stores them.
_Avoid_: Circle forms, form limits, circle limits

**Seen form**:
A creature that the player has checked as seen by the character. Wild Shape
and Shapechange offer only the seen forms.
_Avoid_: Known form (a 2024 rule), favorite, prepared form

**Transform**:
The action that puts a character in a form. It spends what the form costs.
_Avoid_: Shapeshift, change (Change form is the button that replaces a form at
no cost), morph

**Turn back**:
The action that ends a form. A form can also end by itself, for example at 0
hit points.
_Avoid_: Revert, dismiss, end form

**Stat block**:
The facts, the traits and the actions of a creature, in the order of the SRD.
The popup, the tab of the form and the Compendium show the same part.
_Avoid_: Monster sheet, monster card

**Normal value**:
A number of the character without the form, for example the normal hit points
("Normal HP").
_Avoid_: Own value, real value, original value

**Form mark**:
The green mark at the top right of a number that the form changes. A hover, the
focus or a tap shows the normal value.
_Avoid_: Asterisk, star, disadvantage mark (a condition gives that one)

**Merged item**:
An equipped item that is a part of the form and has no effect until the
character turns back. The player can choose unmerged items, which work as
usual, in a form of Wild Shape or Shapechange.
_Avoid_: Absorbed item, worn item (for an unmerged item)

**Exhaustion**:
A level from 0 to 6 on the character. The app applies its effects on the
speed and the hit point maximum, and level 6 is death.
_Avoid_: Fatigue, exhaustion condition

**Item**:
A thing that a character has in the Inventory: a weapon, an armor, a
shield, gear, treasure, a magic item or a custom item. In the docs of the
Compendium, "item" also means one piece of content of a list.
_Avoid_: Equipment (the name of the box), possession, object

**Item type**:
The group of an item: Weapon, Armor, Gear, Magic item or Treasure. The
user reads the word "Type". It is not the subtype of an item, such as a
martial melee weapon, a light armor or a wand.
_Avoid_: Kind, category (the category of gear is its subtype)

**Inventory**:
The popup with all the items of one character: the list, the item panel
and the list to add from. The Equipment step of the builder shows the same
part with no dialog.
_Avoid_: Items panel, backpack, equipment list

**Equipped**:
An item that is in use now, so that it changes the sheet: a weapon in use,
the worn armor and shield, or a magic item. Gear, treasure and a custom
item cannot be equipped.
_Avoid_: Carried, in hand, worn (as a state of the Inventory), active

**Attuned**:
The equipped state of a magic item that needs attunement. The limit is 3,
and the app marks a character with more.
_Avoid_: Bonded

**Custom item**:
An item that the user makes on one character from a typed name. Its type
is Gear or Treasure. It changes no value of the sheet and it cannot be
equipped.
_Avoid_: Homebrew item (a homebrew magic item is content of a form), other
item

**Item notes**:
The text of the user on one item of one character. For a custom item it
is the only text.
_Avoid_: Description, comment, name

**Consumable**:
A fact of an item that one use spends: one use takes 1 from the quantity,
for example a potion.
_Avoid_: Used up, single-use

**Base item**:
The weapon or the armor that an option of a magic item is made from, for
example the Longsword of a Longsword +1.
_Avoid_: Base type, parent item

**Item view**:
The part that shows the facts and the text of one item, in a Compendium
entry and in the item panel of the Inventory.
_Avoid_: Item card, item detail

**Total weight**:
The weight of each item of the Inventory times its quantity, with the
coins at 50 for a pound.
_Avoid_: Load, encumbrance (a step of the mark)

**Carrying capacity**:
The Strength score times 15 lb., times the factor of the size for the
capacity. The sheet marks a total weight above it.
_Avoid_: Max load, weight limit

**Size for the capacity**:
The size that the carrying capacity uses. It starts at the size of the
race, and the user can change it in the builder.
_Avoid_: Carry size, size override

**Variant encumbrance**:
A switch of one character that gives the weight mark three steps:
Encumbered, Heavily encumbered and Over capacity. It changes no value of
the sheet.
_Avoid_: Encumbrance rules, realistic weight

**Coins**:
The five counts of a character: cp, sp, ep, gp and pp. The app changes no
coin into a different coin. "Gold" is the name of the box that shows their
worth.
_Avoid_: Money, currency, wealth

**Step**:
One part of the character builder, for example Class or Proficiencies. The
builder has ten steps in a fixed order, and each step opens at any time.
_Avoid_: Tab, page, stage

**Step rail**:
The row of step buttons across the top of the character builder. It shows
the open step and the left mark of each step.
_Avoid_: Step bar, stepper, breadcrumb, tabs

**Left mark**:
The small yellow count of the picks that are left, on a step in the step
rail and at the heading of a selection: "2 left".
_Avoid_: Badge, "Still to do", remaining count

**Summary card**:
The narrow card at the right of a step in the character builder. It shows
the name, the class, the background, the race and the main values of the
character, and it has no control.
_Avoid_: Preview, mini sheet, sidebar

**Detail panel**:
The panel that shows the full content of the option that the player clicked
in a list, with the button that makes the pick.
_Avoid_: Preview pane, info box, tooltip

**Pick block**:
The block that takes the place of the list and the detail panel after the
main pick of the Background or Race step. Its header has the name, the left
mark, About, Customize and Change; its body has Choices and "Also
choose".
_Avoid_: Card, summary (the summary card is the column at the right of a step)

**Class block**:
The block of one class on the Class step, with its level, its choices, its
hit points and its picks on other steps.
_Avoid_: Class card (a class card is the button that picks a class), class row

**Choice row**:
One choice of a class level on the Class step. It opens to show its
options, and it shows its pick when it is closed.
_Avoid_: Accordion, selection row

**Level up**:
The gain of one level in one class. The Level up popup of the sheet and
the builder walks the player through it.
_Avoid_: Wizard, level-up wizard (the user reads "wizard" as the class),
advancement

**Replacement**:
The optional change of one known spell or one invocation for another when a
class gains a level.
_Avoid_: Swap, retrain

**Summary**:
The last page of the Level up popup. It lists everything that changes on
the character sheet with the new level.
_Avoid_: List of changes, review page, diff

**Sheet style**:
The tape pattern, the accent color and the sticker icon of one character.
Each one comes from the class until the player picks it in the Description
step. It is part of the character and not a preference.
_Avoid_: Theme (the look of the app), skin, sheet theme

**Tape**:
A strip of washi tape in the pattern and the accent color of a character. It
marks a box of the sheet, the photo and a row of the Characters page.
_Avoid_: Ribbon, tape label

**Accent color**:
One of 13 colors of a character. The tape, the sticker, the highlighter and
the spent slots have it.
_Avoid_: Class color (the class only gives the default), theme color

**Sticker**:
A pixel icon that is cut out with a white edge. The sticker of the character
is beside its name, and a star sticker marks Inspiration.
_Avoid_: Badge, stamp, class icon (the ink icon beside the name of a class)

**Highlighter**:
The stroke in the accent color behind the save and the skills of the ability
that the user hovers or selects.
_Avoid_: Marker, yellow highlight

**Photo**:
The image of a character as a taped instant photo, beside the sheet and on
the Characters page.
_Avoid_: Portrait, avatar, picture

**Page marker**:
The look of a condition on the sheet: a pale tab with a darker end that holds
the X. The pick itself is still a token.
_Avoid_: Flag, sticky tab

**Compendium**:
The set of reference pages for the SRD content and the homebrew content, and
its menu item. It has a list for most types of content and an entry for most
pieces of content: the subclasses have entries and no list, and the pact
boons show only on the entry of the Warlock. It only reads content.
_Avoid_: Browse pages, wiki, library, reference (as the name of the feature)

**Entry**:
The page of the Compendium about one item, for example one spell or one
class. An SRD item and a pack item with the same key each have an entry.
A row of a list is not an entry. A feature in the Features & traits box of
the sheet is a feature entry, not this term.
_Avoid_: Detail page, article, record (a record is the stored data)
