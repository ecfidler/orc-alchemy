// PROTOTYPE (ORC-640), throwaway: the character sheet while the character is in a form.
import "../kit/proto.css";
import "../orc-639-wild-shape-popup/popup.css";
import "./form.css";
import { mountPrototype, type PrototypeDefinition } from "../kit/index.ts";
import type { VariantState } from "../kit/types.ts";
import { ROUND } from "./round.ts";
import { formOf, Stage } from "./Stage.tsx";

const SEEN = ["wolf", "black-bear", "ape", "giant-goat", "panther", "boar", "cat", "spider", "crocodile", "constrictor-snake", "giant-eagle", "brown-bear"];
const HIGH = [
  "adult-red-dragon",
  "wolf",
  "giant-spider",
  "giant-constrictor-snake",
  "lantern-moth",
  "giant-eagle",
  "unicorn",
  "treant",
  "giant-ape",
  "mammoth",
];
const used = (n: number) => ({ spent: { "resource/druid/wild-shape": n } });
/** Druid 5 as a Wolf, with 32 of the own hit points and 7 of 11 hit points of the form. */
const wolf: VariantState = { seen: SEEN, sel: "wolf", tab: "form", play: { ...used(1), currentHp: 32 }, form: formOf("wolf", "wild-shape", { hp: 7 }) };
const inForm = (key: string, source: Parameters<typeof formOf>[1], more: Parameters<typeof formOf>[2] = {}, state: VariantState = {}): VariantState => ({
  seen: HIGH,
  sel: key,
  tab: "form",
  form: formOf(key, source, more),
  ...state,
});
const snake = inForm("giant-constrictor-snake", "shapechange", { mark: "shapechange" }, { play: { concentration: "shapechange" } });
const restrained = { conditions: ["restrained"] };

const definition: PrototypeDefinition = {
  ticket: "ORC-640",
  title: "Sheet in a form",
  slug: "orc-640-sheet-in-form",
  question: "How does the character sheet look while the character is in a form?",
  groups: [
    {
      label: "Mark",
      variants: [
        {
          id: "mark-star",
          label: "A: asterisk",
          note: "Druid 5 as a Wolf. The asterisk is now the small spark of the sparkles icon, in green. It is after each number that is not the own number. Hold the mouse on one, or tap it, for the normal number.",
          render: () => <Stage who="druid5" looks={{ mark: "star" }} begin={wolf} />,
        },
        {
          id: "mark-line",
          label: "B: dotted line",
          note: "The number itself is green, with a dotted line under it.",
          render: () => <Stage who="druid5" looks={{ mark: "line" }} begin={wolf} />,
        },
        {
          id: "mark-arrow",
          label: "C: arrow",
          note: "A small arrow says if the number is higher or lower than the own number: green and up, or red and down.",
          render: () => <Stage who="druid5" looks={{ mark: "arrow" }} begin={wolf} />,
        },
      ],
    },
    {
      label: "Hit points",
      variants: [
        {
          id: "hp-row",
          label: "A: label row",
          note: "The own hit points are at the end of the label row of the Hit Points box. Click the numbers and deal 20 damage: the form ends, and the note stays.",
          render: () => <Stage who="druid5" looks={{ hp: "row" }} begin={wolf} />,
        },
        {
          id: "hp-caption",
          label: "B: under the numbers",
          note: "The own hit points are on the line under the numbers. That line also has the red text “Maximum halved” of exhaustion, which takes their place.",
          states: { exhausted: { ...wolf, play: { ...used(1), currentHp: 19, exhaustion: 4 } } },
          render: () => <Stage who="druid5" looks={{ hp: "caption" }} begin={wolf} />,
        },
        {
          id: "hp-column",
          label: "C: third part",
          note: "Your answer. The normal hit points have a third part of the box, beside those of the form. Click the numbers and deal 20 damage: the form ends, and the note stays.",
          states: { exhausted: { ...wolf, play: { ...used(1), currentHp: 19, exhaustion: 4 } } },
          render: () => <Stage who="druid5" looks={{ hp: "column" }} begin={wolf} />,
        },
      ],
    },
    {
      label: "Which form",
      variants: [
        {
          id: "place-token",
          label: "A: in Conditions",
          note: "The form is the first entry of Conditions and statuses, with Turn back in it. Click its name to go to the stat block. The tab has Turn back too.",
          render: () => <Stage who="druid5" looks={{ place: "token" }} begin={wolf} />,
        },
        {
          id: "place-strip",
          label: "B: strip at the top",
          note: "A strip under the name says which form it is. It moves the sheet down when the form starts, and up when it ends.",
          render: () => <Stage who="druid5" looks={{ place: "strip" }} begin={wolf} />,
        },
        {
          id: "place-header",
          label: "C: name box",
          note: "The name box says which form it is, and Turn back is beside Rest.",
          render: () => <Stage who="druid5" looks={{ place: "header" }} begin={wolf} />,
        },
      ],
    },
    {
      label: "Tab name",
      variants: [
        {
          id: "tab-full",
          label: "A: full name",
          note: "Druid 20 as a Giant Constrictor Snake with Shapechange. The tab has its full name, and the tabs with no place go to More. The other tabs have an order of the player here.",
          render: () => (
            <Stage
              who="druid20"
              show="features"
              looks={{ tab: "full" }}
              begin={{ ...snake, organization: { tabRow: ["items", "race", "class/druid", "background"] } }}
            />
          ),
        },
        {
          id: "tab-cut",
          label: "B: cut",
          note: "The name is cut at 132 pixels, as each long tab name is today.",
          render: () => <Stage who="druid20" show="features" looks={{ tab: "cut" }} begin={snake} />,
        },
        {
          id: "tab-short",
          label: "C: creature only",
          note: "The tab has only the name of the creature.",
          render: () => <Stage who="druid20" show="features" looks={{ tab: "short" }} begin={snake} />,
        },
      ],
    },
    {
      label: "Spellcasting",
      variants: [
        {
          id: "cast-row",
          label: "A: label row",
          note: "The label row of the Spellcasting box says that there is no casting. Click a spell: Cast is disabled there. Hold the mouse on it, or tap it, for the reason.",
          states: { panel: { ...wolf, spells: true, "spell-at": "moonbeam" } },
          render: () => <Stage who="druid5" show="spells" looks={{ cast: "row" }} begin={wolf} />,
        },
        {
          id: "cast-panel",
          label: "B: only at Cast",
          note: "The Spellcasting box does not change. Only the disabled Cast button in the Spells panel says why.",
          render: () => <Stage who="druid5" show="spells" looks={{ cast: "panel" }} begin={wolf} />,
        },
        {
          id: "cast-muted",
          label: "C: muted spells",
          note: "The spells are muted, with the reason at the top. This line moves the boxes under it.",
          render: () => <Stage who="druid5" show="spells" looks={{ cast: "muted" }} begin={wolf} />,
        },
      ],
    },
    {
      label: "Try it",
      variants: [
        {
          id: "start",
          label: "Before",
          note: "Druid 5 in the own form. Click Transform… in the Wild Shape entry and pick a form.",
          render: () => <Stage who="druid5" show="features" begin={{ seen: SEEN, sel: "wolf", play: { currentHp: 32 } }} />,
        },
        {
          id: "bear",
          label: "Worn items",
          note: "Brown Bear with the shield on. Click the Armor Class for the rows, and open “Items the form wears” in the tab to change an item. The Attacks box has Multiattack under the table.",
          states: { items: { ...inForm("brown-bear", "wild-shape", { worn: ["Shield"] }, { seen: SEEN, play: used(1) }), tab: "items" } },
          render: () => <Stage who="druid5" begin={inForm("brown-bear", "wild-shape", { worn: ["Shield"] }, { seen: SEEN, play: used(1) })} />,
        },
        {
          id: "spider",
          label: "Limits",
          note: "Giant Spider: the Web has a circle in the Attacks box and in the tab. They are the same circle.",
          render: () => <Stage who="druid20" show="attacks" begin={inForm("giant-spider", "wild-shape")} />,
        },
        {
          id: "dragon",
          label: "Dragon",
          note: "Shapechange into an Adult Red Dragon. The tab has Change form, and casting still works.",
          render: () => (
            <Stage
              who="druid20"
              begin={inForm("adult-red-dragon", "shapechange", { mark: "shapechange", hp: 201 }, { play: { concentration: "shapechange" } })}
            />
          ),
        },
        {
          id: "polymorph",
          label: "Polymorph",
          note: "A Giant Ape by Polymorph: the class features, race traits and items have no effect. Look at the other tabs too.",
          states: { features: { ...inForm("giant-ape", "polymorph", { mark: "polymorph" }, { play: { concentration: "polymorph" } }), tab: "all" } },
          render: () => <Stage who="druid20" begin={inForm("giant-ape", "polymorph", { mark: "polymorph" }, { play: { concentration: "polymorph" } })} />,
        },
        {
          id: "true-polymorph",
          label: "True Polymorph",
          note: "The tab has the button to keep the form after the full hour.",
          render: () => (
            <Stage
              who="druid20"
              show="features"
              begin={inForm("treant", "true-polymorph", { mark: "true-polymorph" }, { play: { concentration: "true-polymorph" } })}
            />
          ),
        },
        {
          id: "zero",
          label: "Form ends",
          note: "The Wolf took 12 damage with 7 hit points left. The note stays until you close it or change something, and Undo gives the form back.",
          render: () => (
            <Stage
              who="druid5"
              begin={{
                ...wolf,
                tab: "all",
                form: null,
                play: { ...used(1), currentHp: 27 },
                note: {
                  text: "12 damage. Wolf at 0 hit points: turned back, and 5 damage to your own hit points.",
                  before: { play: wolf.play, form: wolf.form, tab: "form" },
                  undone: "12 damage undone. Transformed: Wolf.",
                },
              }}
            />
          ),
        },
        {
          id: "speed",
          label: "Conditions",
          note: "A Wolf with exhaustion 2: the speed has the mark and the red cause. With Restrained both speeds are 0, so there is no mark.",
          states: { restrained: { ...wolf, play: { ...(wolf.play as object), ...restrained } } },
          render: () => <Stage who="druid5" begin={{ ...wolf, play: { ...(wolf.play as object), exhaustion: 2 } }} />,
        },
        {
          id: "rest",
          label: "Long rest",
          note: "Druid 20 as a Wolf. Click Rest, then Long rest: the form ends, or the druid stays in it.",
          render: () => <Stage who="druid20" begin={inForm("wolf", "wild-shape", { hp: 4 }, { play: { currentHp: 90 } })} />,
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
