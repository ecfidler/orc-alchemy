// PROTOTYPE (ORC-639), throwaway: the popup that picks a form for Wild Shape and for the spells that change a character
// into a creature, on the real character sheet with the real rules engine.
import "../kit/proto.css";
import "./popup.css";
import { mountPrototype, type PrototypeDefinition } from "../kit/index.ts";
import type { VariantState } from "../kit/types.ts";
import { ROUND } from "./round.ts";
import { Stage } from "./Sheet.tsx";

const SEEN = [
  "wolf",
  "black-bear",
  "ape",
  "giant-goat",
  "panther",
  "boar",
  "elk",
  "giant-badger",
  "mastiff",
  "cat",
  "rat",
  "spider",
  "crocodile",
  "constrictor-snake",
  "octopus",
  "giant-eagle",
  "brown-bear",
];
const HIGH = ["adult-red-dragon", "wolf", "giant-spider", "lantern-moth", "giant-eagle", "unicorn", "treant", "giant-ape", "mammoth"];
const start: VariantState = { seen: SEEN, sel: "black-bear", view: "form" };
const over: VariantState = { seen: SEEN, sel: "giant-eagle", flipped: ["later", "never"] };
const spent = (n: number) => ({ spent: { "resource/druid/wild-shape": n } });
const looks = {
  wolf: { seen: HIGH, sel: "wolf", view: "form" },
  dragon: { seen: HIGH, sel: "adult-red-dragon", view: "form" },
  spider: { seen: HIGH, sel: "giant-spider", view: "form" },
  homebrew: { seen: HIGH, sel: "lantern-moth", view: "form" },
};

const definition: PrototypeDefinition = {
  ticket: "ORC-639",
  title: "Wild Shape popup",
  slug: "orc-639-wild-shape-popup",
  question: "How does the popup that picks a form look, from the button on the sheet to Transform, and how does the stat block look?",
  groups: [
    {
      label: "Way in",
      variants: [
        {
          id: "in-entry",
          label: "A: in the entry (picked)",
          note: "The Wild Shape entry of the sheet has the button. Click it: the first time, the popup opens with a checkbox on each form.",
          render: () => <Stage who="druid5" wayIn="button" show="Wild Shape" />,
        },
        {
          id: "in-name",
          label: "B: the name",
          note: "The entry has no new button. A click on the name “Wild Shape” opens the popup, as a spell name opens the Spells panel.",
          render: () => <Stage who="druid5" wayIn="name" show="Wild Shape" />,
        },
        {
          id: "in-row",
          label: "C: beside Rest",
          note: "The button is at the top of the sheet, beside Rest. It is always in view there, also when the entry is closed.",
          render: () => <Stage who="druid5" wayIn="row" />,
        },
      ],
    },
    {
      label: "Transform",
      variants: [
        {
          id: "foot",
          label: "A: at the bottom (picked)",
          note: "Druid 5. Transform stays in view at the bottom while the stat block scrolls. “Items the form wears” opens above it. After Transform, the sheet spends the use and the note has Undo. The sheet in a form is ORC-640, so nothing else changes on it here.",
          states: { items: { ...start, "items-open": true, worn: ["Shield"] } },
          render: () => <Stage who="druid5" start="wild-shape" frame="foot" begin={start} />,
        },
        {
          id: "top",
          label: "B: beside the name",
          note: "Transform is where Cast is in the Spells panel. The items are always open between the name and the stat block, and the button scrolls away with the text.",
          render: () => <Stage who="druid5" start="wild-shape" frame="top" begin={start} />,
        },
        {
          id: "steps",
          label: "C: second popup",
          note: "Transform is where Cast is, and the panel has only the stat block. A click opens a small popup with the items and the cost, and a second Transform.",
          states: { second: { ...start, step: true } },
          render: () => <Stage who="druid5" start="wild-shape" frame="steps" begin={start} />,
        },
      ],
    },
    {
      label: "Stat block",
      variants: [
        {
          id: "boxes",
          label: "A: boxes",
          note: "Shapechange of a druid 20, so that a dragon can show. The numbers of play are in the boxes of the character sheet, and the rest is in lines. Lantern Moth is an invented homebrew creature with missing parts.",
          states: looks,
          render: () => <Stage who="druid20" start="shapechange" look="boxes" begin={looks.wolf} />,
        },
        {
          id: "lines",
          label: "B: lines (picked)",
          note: "The stat block as the SRD prints it: a bold label and its value on each line, with the six abilities in one row.",
          states: looks,
          render: () => <Stage who="druid20" start="shapechange" look="lines" begin={looks.wolf} />,
        },
        {
          id: "grid",
          label: "C: grid",
          note: "The grid of the spell view, and each trait and action with its name as a heading, as in the Compendium.",
          states: looks,
          render: () => <Stage who="druid20" start="shapechange" look="grid" begin={looks.wolf} />,
        },
      ],
    },
    {
      label: "States",
      variants: [
        {
          id: "first",
          label: "First time",
          note: "No form is seen yet, so the popup opens with the checkboxes. Clear them all and click Done to see the empty list.",
          states: { empty: { check: false } },
          render: () => <Stage who="druid5" start="wild-shape" begin={{ check: true }} />,
        },
        {
          id: "over",
          label: "Past limits",
          note: "A druid 5 has CR 1/2 and no flying speed. The two seen forms past the limits are in a closed group, and the character can still take them.",
          render: () => <Stage who="druid5" start="wild-shape" begin={over} />,
        },
        {
          id: "no-uses",
          label: "No uses",
          render: () => <Stage who="druid5" start="wild-shape" begin={{ ...start, play: spent(2) }} />,
          note: "Each use is spent. The list still works for reading.",
        },
        {
          id: "zero",
          label: "0 HP",
          note: "Transform is disabled with its reason. The list still works for reading.",
          render: () => <Stage who="druid5" start="wild-shape" begin={{ ...start, play: { currentHp: 0 } }} />,
        },
        {
          id: "circle",
          label: "Circle forms",
          note: "An invented circle gives two elementals at the cost of two uses. They are at the top, with no checkbox. One use is spent here, so the character cannot take one.",
          states: { rested: { ...start, sel: "air-elemental", play: {} } },
          render: () => <Stage who="druid5" start="wild-shape" circle begin={{ ...start, sel: "air-elemental", play: spent(1) }} />,
        },
        {
          id: "circle-costs",
          label: "Circle costs",
          note: "Two features of the circle have a cost button on the sheet. Here the buttons open the popup and do not spend: “Shape of the Storm” opens it at the first elemental.",
          render: () => <Stage who="druid5" circle show="Shape of the Storm" begin={{ seen: SEEN }} />,
        },
        {
          id: "gone",
          label: "Pack off",
          note: "Ash Elk is a seen form from a pack that is off now. Its row is at the end of the list.",
          render: () => <Stage who="druid5" start="wild-shape" begin={{ seen: ["ash-elk", ...SEEN], sel: "ash-elk" }} />,
        },
      ],
    },
    {
      label: "Spells",
      variants: [
        {
          id: "by-spell",
          label: "By a spell",
          note: "A fighter 5 that a wizard changed into a creature. The way in is the last entry of “+ Add condition”. The groups start closed, because the list has each beast.",
          render: () => <Stage who="fighter5" start="polymorph" bySpell begin={{ flipped: ["cr-1"], sel: "giant-toad" }} />,
        },
        {
          id: "cast-self",
          label: "On yourself",
          note: "The Spells panel at Polymorph, with “Cast on yourself” beside Cast. The link “--concentrating” starts with Moonbeam on.",
          states: { concentrating: { spells: true, play: { concentration: "moonbeam" } } },
          render: () => <Stage who="druid20" spell="polymorph" />,
        },
        {
          id: "slot-split",
          label: "Slot A: on Transform (picked)",
          note: "Transform has the arrow of the Cast button, with the same menu “Cast at a higher level”.",
          render: () => <Stage who="druid20" start="polymorph" slotChoice="split" begin={{ flipped: ["cr-8"], sel: "tyrannosaurus-rex" }} />,
        },
        {
          id: "slot-select",
          label: "Slot B: a menu",
          note: "The slot is a menu beside Transform. It starts at the lowest slot that is left.",
          render: () => <Stage who="druid20" start="polymorph" slotChoice="select" begin={{ flipped: ["cr-8"], sel: "tyrannosaurus-rex" }} />,
        },
        {
          id: "shapechange",
          label: "Shapechange",
          note: "Cast of Shapechange opens this popup. The seen list is the same as for Wild Shape, and it can have any type but constructs and undead.",
          render: () => <Stage who="druid20" start="shapechange" begin={{ seen: HIGH, sel: "unicorn" }} />,
        },
        {
          id: "change-form",
          label: "Change form",
          note: "Shapechange is on. The popup opens again for a new form, with no slot.",
          render: () => <Stage who="druid20" start="shapechange" changing begin={{ seen: HIGH, sel: "treant" }} />,
        },
        {
          id: "animal-shapes",
          label: "Animal Shapes",
          note: "Beasts of CR 4 or lower, Large or smaller. The four beasts that are within CR 4 but too large are not in the list.",
          render: () => <Stage who="druid20" start="animal-shapes" begin={{ flipped: ["cr-4"] }} />,
        },
        {
          id: "bat-once",
          label: "Cloak A: at once (picked)",
          note: "Cloak of the Bat has one form. The Polymorph button transforms the character at once, and the note has Undo.",
          render: () => <Stage who="bat" cloak="once" show="Polymorph" />,
        },
        {
          id: "bat-popup",
          label: "Cloak B: popup",
          note: "The Polymorph button opens the popup with the one form and no list.",
          render: () => <Stage who="bat" cloak="popup" show="Polymorph" />,
        },
      ],
    },
  ],
};

mountPrototype({ ...definition, rounds: [ROUND] });

// The bar of the prototype covers the top of the window. The popups of this page go below it.
const chrome = document.getElementById("proto-chrome");
const setBar = () => document.documentElement.style.setProperty("--bar", `${Math.max(0, chrome?.getBoundingClientRect().bottom ?? 0)}px`);
if (chrome) {
  new ResizeObserver(setBar).observe(chrome);
  window.addEventListener("scroll", setBar, { passive: true });
}
setBar();
