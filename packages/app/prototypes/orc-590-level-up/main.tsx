// PROTOTYPE (ORC-590), throwaway: the Level up popup, from the button to the note with Undo. It runs the real rules
// engine and the real builder controls on a copy of a character.
import "../kit/proto.css";
import "./level-up.css";
import { mountPrototype, type PrototypeDefinition } from "../kit/index.ts";
import { BuilderScreen, SheetScreen } from "./Screens.tsx";

const definition: PrototypeDefinition = {
  ticket: "ORC-590",
  title: "Level up popup",
  slug: "orc-590-level-up",
  question: "How does the Level up popup look and move, from the button on the sheet to the note with Undo?",
  groups: [
    {
      label: "Frame",
      variants: [
        {
          id: "steps",
          label: "A: steps on top",
          note: "Bard 2 to 3, with a subclass. The popup is as wide as other popups (720 px) and keeps its size. The pages are a row of steps.",
          render: () => <SheetScreen character="bard2" start={{ open: "bard", page: "hit-points" }} frame="steps" />,
        },
        {
          id: "list",
          label: "B: list at the side",
          note: "The same level in a wide popup. The pages are a list at the left, with your picks under each name. On a phone the list is a row of steps.",
          render: () => <SheetScreen character="bard2" start={{ open: "bard", page: "hit-points" }} frame="list" />,
        },
        {
          id: "panel",
          label: "C: panel beside the sheet",
          note: "The same level in a panel at the right, with the sheet in view. One page at a time, with Back and Next only.",
          render: () => <SheetScreen character="bard2" start={{ open: "bard", page: "hit-points" }} frame="panel" />,
        },
      ],
    },
    {
      label: "Levels",
      variants: [
        {
          id: "fighter-2",
          label: "No choice",
          note: "Fighter 1 to 2: only hit points and the list of changes. Starts on the sheet with the popup closed: click Level up.",
          render: () => <SheetScreen character="fighter1" />,
        },
        {
          id: "rogue-4",
          label: "Improvement or feat",
          note: "Rogue 3 to 4. Both ways are on one page.",
          render: () => <SheetScreen character="rogue3" start={{ open: "rogue", page: "improvement" }} />,
        },
        {
          id: "warlock-5",
          label: "New and replaced spells",
          note: "Warlock 4 to 5: a new spell, a new invocation, and one of each can be replaced. One pact slot is spent, and it stays spent.",
          render: () => <SheetScreen character="warlock4" start={{ open: "warlock", page: "spells" }} />,
        },
        {
          id: "sorcerer-3",
          label: "Two of a list",
          note: "Sorcerer 2 to 3: two Metamagic options, with the text of each beside the list.",
          render: () => <SheetScreen character="sorcerer2" start={{ open: "sorcerer", page: "choices" }} />,
        },
        {
          id: "ranger-6",
          label: "Only a replacement",
          note: "Ranger 5 to 6 gives no new spell, so the Spells page has only the optional part.",
          render: () => <SheetScreen character="ranger5" start={{ open: "ranger", page: "spells" }} />,
        },
        {
          id: "new-class",
          label: "New class",
          note: "A level 5 fighter takes a level of another class.",
          render: () => <SheetScreen character="fighter5" start={{ open: "fighter", page: "class" }} />,
        },
        {
          id: "cleric-5",
          label: "Many new spells",
          note: "Cleric 4 to 5, hurt: 28 of 39 hit points. A new spell level opens, which is one line in the list of changes.",
          render: () => <SheetScreen character="cleric4" start={{ open: "cleric", page: "changes" }} />,
        },
        {
          id: "bard-17",
          label: "Long list",
          note: "Bard 16 to 17: the proficiency bonus goes up, so almost every number changes.",
          render: () => <SheetScreen character="bard16" start={{ open: "bard", page: "changes" }} />,
        },
      ],
    },
    {
      label: "Other forms",
      variants: [
        {
          id: "spells-page",
          label: "Spells: list in the page",
          note: "The other form of the Spells page: the list of spells and the text of a spell are in the page, with no second popup. Compare with New and replaced spells.",
          render: () => <SheetScreen character="warlock4" start={{ open: "warlock", page: "spells" }} look={{ spells: "page" }} />,
        },
        {
          id: "class-all",
          label: "Class: all classes at once",
          note: "The other form of the class page: all the other classes show below yours at once. Compare with New class.",
          render: () => <SheetScreen character="fighter5" start={{ open: "fighter", page: "class" }} look={{ classes: "all" }} />,
        },
        {
          id: "changes-two",
          label: "Changes: two columns",
          note: "The other form of the list of changes: the numbers are beside the features. It needs the wide popup of frame B. Compare with Long list.",
          render: () => <SheetScreen character="bard16" start={{ open: "bard", page: "changes" }} frame="list" look={{ changes: "two" }} />,
        },
      ],
    },
    {
      label: "Button",
      variants: [
        {
          id: "builder",
          label: "In the builder",
          note: "The button is in the class block. The popup skips the class page, and Back goes to it. The class block here is a drawing: About and Change do nothing.",
          render: () => <BuilderScreen character="fighter5" />,
        },
        {
          id: "level-20",
          label: "Level 20",
          note: "The button is off. The reason is a tooltip: point at the button, or tap it on a phone.",
          render: () => <SheetScreen character="fighter20" />,
        },
        {
          id: "no-class",
          label: "No class",
          note: "A character with no class cannot level up on the sheet. The reason is a tooltip.",
          render: () => <SheetScreen character="noclass" />,
        },
      ],
    },
  ],
};

mountPrototype(definition);

// The bar of the prototype covers the top of the window. The popups of this page go below it.
const chrome = document.getElementById("proto-chrome");
const setBar = () => document.documentElement.style.setProperty("--bar", `${Math.max(0, chrome?.getBoundingClientRect().bottom ?? 0)}px`);
if (chrome) {
  new ResizeObserver(setBar).observe(chrome);
  window.addEventListener("scroll", setBar, { passive: true });
}
setBar();
