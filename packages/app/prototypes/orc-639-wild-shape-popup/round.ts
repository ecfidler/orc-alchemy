// PROTOTYPE (ORC-639), throwaway: the decision round of the page. The same round goes to the database of the Artifact.
import type { Round } from "../kit/rounds.ts";

export const ROUND: Round = {
  id: "orc-639-round-1",
  title: "Wild Shape popup",
  ticket: "ORC-639",
  background: [
    "The popup follows the Spells panel: the list at the left, the selected form at the right, and two views on a phone. The seen forms, the limits and the items work as you decided in ORC-634 to ORC-638.",
    "I will make these changes unless you object in a note or in the thread: the header has boxes for the uses, the highest CR and the duration; the popup opens at the current form, or else at the first one; two pressed buttons, such as Climbs and Swims, show only the forms that do both; a limit or a reason shows beside Transform; and a cast that ends another concentration asks first, as Cast does today.",
    "The sheet does not change after Transform on this page, because the sheet in a form is the next prototype (ORC-640).",
  ],
  questions: [
    {
      id: "way-in",
      title: "How does a druid open the popup?",
      options: [
        {
          key: "a",
          label: "A button in the Wild Shape entry",
          detail: "It is beside the uses that it spends. You scroll to the entry first, and a closed entry hides the button.",
          variant: "in-entry",
        },
        {
          key: "b",
          label: "The name of the entry",
          detail: "It adds nothing to the sheet, but nothing says that the name now opens a popup for an action.",
          variant: "in-name",
        },
        {
          key: "c",
          label: "A button beside Rest",
          detail: "It is quick to find at the top. That row has five buttons then, and only druids have this one.",
          variant: "in-row",
        },
      ],
      recommended: "a",
      why: "The other actions with a cost have their button in their entry too, so a player already looks there.",
    },
    {
      id: "transform",
      title: "Where are Transform and the items that the form wears?",
      options: [
        {
          key: "a",
          label: "A bar at the bottom",
          detail: "Transform and its cost stay in view while you read a long stat block. The items open above the bar when you want them.",
          variant: "foot",
        },
        {
          key: "b",
          label: "Beside the name",
          detail: "Transform is where Cast is in the Spells panel. The items take space above each stat block, and the button scrolls away.",
          variant: "top",
        },
        {
          key: "c",
          label: "A second popup",
          detail: "The panel has only the stat block. Each Transform takes two clicks, and you always see the items first.",
          variant: "steps",
        },
      ],
      recommended: "a",
      why: "A long stat block scrolls, and Transform stays in reach. The items start unchecked, so you can leave that part closed when the form wears nothing.",
    },
    {
      id: "stat-block",
      title: "How does the stat block look?",
      body: "The same look goes on the Wild Shape tab of the sheet and on the monster pages of the Compendium. Pick Wolf, Adult Red Dragon and Lantern Moth in the list to compare a short, a long and an incomplete one.",
      options: [
        {
          key: "a",
          label: "Boxes",
          detail: "Armor Class, hit points and speed are large, in the boxes of the character sheet. The rest is in lines.",
          variant: "boxes",
        },
        { key: "b", label: "Lines", detail: "It looks like the stat block in the rules. No number stands out.", variant: "lines" },
        { key: "c", label: "Grid", detail: "It looks like a spell. Each trait and action has its name as a heading, so it is the longest.", variant: "grid" },
      ],
      recommended: "a",
      why: "Armor Class, hit points and speed are what you compare between two forms, and the list does not show them.",
    },
    {
      id: "slot",
      title: "How do you pick a higher spell slot for “Cast on yourself”?",
      options: [
        { key: "a", label: "The arrow on Transform", detail: "It is the same button and the same menu as Cast in the Spells panel.", variant: "slot-split" },
        {
          key: "b",
          label: "A menu beside Transform",
          detail: "The slot is always in view and starts at the lowest one that is left. It takes more space in the bar.",
          variant: "slot-select",
        },
      ],
      recommended: "a",
      why: "These spells gain nothing from a higher slot, so you need the menu only when the lower slots are spent.",
    },
    {
      id: "circle-costs",
      title: "What do the cost buttons of a circle's Wild Shape features do?",
      body: "An imported circle can have a feature that spends uses of Wild Shape, with a button such as “2 Wild Shape”. Transform in the popup also spends the uses.",
      options: [
        {
          key: "a",
          label: "They open the popup",
          detail: "The popup opens at the forms of that feature, and only Transform spends the uses.",
          variant: "circle-costs",
        },
        {
          key: "b",
          label: "They go away",
          detail: "There is one way in, the Wild Shape entry. A feature that spends a use for something else loses its button.",
        },
        { key: "c", label: "They spend, as today", detail: "Nothing changes for them. A player who clicks one and then transforms spends the uses twice." },
      ],
      recommended: "a",
      why: "No use is spent twice. A feature that spends a use for something other than a form keeps the button that it has today.",
    },
    {
      id: "cloak",
      title: "What does the Polymorph button of the Cloak of the Bat do?",
      options: [
        { key: "a", label: "It transforms at once", detail: "One click makes you a bat and spends the use. The note has Undo.", variant: "bat-once" },
        {
          key: "b",
          label: "It opens the popup",
          detail: "You see the stat block of the bat first, with no list, and then click Transform.",
          variant: "bat-popup",
        },
      ],
      recommended: "a",
      why: "The cloak has one form, so there is nothing to pick, and Undo covers a wrong click.",
    },
    {
      id: "texts",
      title: "The new texts",
      body: "Texts that you have not seen yet. Approve, change or remove each one.",
      options: [],
      texts: [
        { id: "open", where: "Button in the Wild Shape entry", text: "Transform…", variant: "in-entry" },
        { id: "check-bar", where: "Beside Done, while you choose forms", text: "Check the creatures that your character has seen.", variant: "first" },
        { id: "search", where: "Label of the search field", text: "Search forms", variant: "foot" },
        { id: "no-match", where: "When the search finds nothing", text: "No forms match.", variant: "foot" },
        { id: "no-form", where: "Right side, with no form in the list", text: "Select a form to read its stat block.", variant: "first" },
        {
          id: "circle-line",
          where: "Under the name of a form from a circle",
          text: "From Circle of the Weathervane. You do not need to have seen it.",
          variant: "circle",
        },
        {
          id: "pack-off",
          where: "A seen form whose pack is off",
          text: "This creature is not in your content. Turn its pack on in My Content to see its stat block.",
          variant: "gone",
        },
        { id: "types", where: "Menu above the list of Shapechange, before you pick a type", text: "All types", variant: "shapechange" },
        { id: "larger", where: "Heading in the list of Animal Shapes", text: "Forms larger than Large (4)", variant: "animal-shapes" },
        { id: "cost", where: "Beside Transform, for Wild Shape", text: "Spends Wild Shape (2 of 2 left).", variant: "foot" },
        { id: "unlimited", where: "Beside Transform, for a druid 20", text: "Your uses of Wild Shape are unlimited." },
        { id: "by-spell-cost", where: "Beside Transform, for “Transformed by a spell”", text: "This spends none of your spell slots.", variant: "by-spell" },
        { id: "change-cost", where: "Beside Transform, for “Change form”", text: "Shapechange is on. A new form spends nothing.", variant: "change-form" },
      ],
      why: "They follow the texts that the Spells panel and the Inventory popup have today.",
    },
  ],
};
