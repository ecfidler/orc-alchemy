import type { Round } from "../kit/rounds.ts";

export const rounds: Round[] = [
  {
    id: "notebook-theme-round-1",
    title: "The notebook look",
    background: [
      "Two testers asked for more color on the character sheet. These questions set the direction. The details of each element come later, in tickets.",
    ],
    questions: [
      {
        id: "q1",
        title: "How far does the look go?",
        options: [
          { key: "a", label: "Colored pencils", detail: "Paper as today, with color in the ink. The least work, and the calmest sheet.", variant: "pencils" },
          { key: "b", label: "Notebook", detail: "Dotted paper, tape, a clipped photo and stickers. Each object has one job.", variant: "notebook" },
          { key: "c", label: "Scrapbook", detail: "Everything, with a color for each section. The sheet is slower to scan.", variant: "scrapbook" },
        ],
        recommended: "b",
        why: "It gives the most character for the color that it adds, and the numbers stay black on white.",
      },
      {
        id: "q2",
        title: "Where does the main color of the sheet come from?",
        options: [
          {
            key: "a",
            label: "The class",
            detail: "One color and one tape pattern for each class. Two characters look different at a glance.",
            variant: "notebook",
          },
          { key: "b", label: "The six abilities", detail: "A color for each ability, on its box and its skills.", variant: "pencils" },
          { key: "c", label: "The section", detail: "Attacks, spells, gear and so on each have a color, the same for all characters.", variant: "scrapbook" },
          { key: "d", label: "The player picks it", detail: "The class color is the start, and a setting on the character changes it." },
        ],
        recommended: "a",
        why: "One color for each sheet stays calm, and the same tape can mark the character in lists.",
      },
      {
        id: "q3",
        title: "Which elements do you want to keep, and which go?",
        body: "Write the names in the note, as they are on the switches: for example keep Stickers, drop Index tabs.",
        options: [],
        variants: ["notebook", "scrapbook", "drawer"],
      },
      {
        id: "q4",
        title: "Can players put their own stickers on a sheet?",
        options: [
          {
            key: "a",
            label: "Later, as its own feature",
            detail: "The look comes first. Stickers need a place in the character record and a way to edit them.",
            variant: "drawer",
          },
          { key: "b", label: "Yes, with the new look", variant: "drawer" },
          { key: "c", label: "No", detail: "Stickers only show a state." },
        ],
        recommended: "a",
        why: "It is the most fun of the ideas, but it changes the saved data and the export.",
      },
    ],
  },
];
