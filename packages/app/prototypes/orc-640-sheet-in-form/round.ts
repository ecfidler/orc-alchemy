// PROTOTYPE (ORC-640), throwaway: the decision round of the page. The same round goes to the database of the Artifact.
import type { Round } from "../kit/rounds.ts";

export const ROUND: Round = {
  id: "orc-640-round-1",
  title: "Sheet in a form",
  ticket: "ORC-640",
  background: [
    "The page is the real sheet with a form on it. You can play the whole loop: transform, take damage, turn back and undo. The numbers, the attacks, the items and the notes follow your answers in ORC-634 to ORC-639, so they are not questions here.",
    "I will make these changes unless you object in a note or in the thread: the tab of the form is always right after All, and you cannot move or hide it; it opens when the form starts, and the tab that you had comes back when the form ends; Turn back is in the tab in each version; the Speed box has one mark for all its speeds; the Hit dice box has the mark too, but the Hit Points box does not, because it shows the own number; and attack cantrips leave the Attacks box while the character cannot cast.",
    "A condition and the mark can be on the same speed. The mark then stays on the number and the red cause stays under it. When a condition makes both speeds 0, there is no mark. “Conditions” in the bar shows both.",
    "The space between the number and the name of a save or a skill gets a few pixels wider, also with no form, so that the mark has a place and no text moves.",
  ],
  questions: [
    {
      id: "mark",
      title: "How does a number that the form changes look?",
      options: [
        {
          key: "a",
          label: "A green asterisk after it",
          detail: "Your idea. The number stays in ink and easy to read. A Giant Ape by Polymorph has about 30 of them.",
          variant: "mark-star",
        },
        {
          key: "b",
          label: "A green number with a dotted line",
          detail: "It needs no extra sign. On a phone the app already uses a dotted line for text that you can tap, and this number is one.",
          variant: "mark-line",
        },
        {
          key: "c",
          label: "An arrow up or down",
          detail: "It also says if the form is better or worse at it. Red already means a condition on this sheet, so the red arrow can mislead.",
          variant: "mark-arrow",
        },
      ],
      recommended: "a",
      why: "It is the only one that leaves the number as it is, and it does not look like a condition or a link.",
    },
    {
      id: "own-hp",
      title: "Where are the own hit points?",
      options: [
        {
          key: "a",
          label: "At the end of the label row",
          detail: "They have a place that is empty today, and they never move or hide. “Hit Points” is then a little left of the middle.",
          variant: "hp-row",
        },
        {
          key: "b",
          label: "Under the numbers of the form",
          detail: "They are closest to the numbers that they belong to. From exhaustion level 4, “Maximum halved” takes the same line and hides them.",
          variant: "hp-caption",
        },
        {
          key: "c",
          label: "In a third part of the box",
          detail: "They are the easiest to find. The numbers of the form have less space, and on a phone the box gets full.",
          variant: "hp-column",
        },
      ],
      recommended: "a",
      why: "It always shows both pairs of numbers and changes nothing else in the box.",
    },
    {
      id: "place",
      title: "Where does the sheet say which form it is?",
      body: "The tab says it in each version. This is about the part of the sheet that you see first, and about a second Turn back there.",
      options: [
        {
          key: "a",
          label: "In Conditions and statuses",
          detail: "It is beside the hit points, also on a phone. Its name opens the stat block. The box can get one more line.",
          variant: "place-token",
        },
        {
          key: "b",
          label: "In a strip under the name",
          detail: "You cannot miss it. The whole sheet moves down when a form starts and up when it ends.",
          variant: "place-strip",
        },
        {
          key: "c",
          label: "In the name box, with Turn back beside Rest",
          detail: "Nothing moves in the sheet. On a phone, the row of buttons gets a second line, and both are out of view when you scroll.",
          variant: "place-header",
        },
      ],
      recommended: "a",
      why: "A form is a status like concentration, and a player looks there first for what is on the character.",
    },
    {
      id: "tab-name",
      title: "How long can the name of the tab be?",
      options: [
        {
          key: "a",
          label: "The full name",
          detail:
            "“Wild Shape - Giant Constrictor Snake” is readable. It takes the place of two or three other tabs, which go to More. On a phone, a name as long as this takes the whole row, and the other tabs are in its menu.",
          variant: "tab-full",
        },
        {
          key: "b",
          label: "Cut at 132 pixels, as other tabs",
          detail: "More tabs stay in the row, but the cut takes the name of the creature: “Shapechange - G…”.",
          variant: "tab-cut",
        },
        {
          key: "c",
          label: "Only the name of the creature",
          detail: "It is short, but it does not say Wild Shape or Polymorph, which you asked for in the project.",
          variant: "tab-short",
        },
      ],
      recommended: "a",
      why: "There is one such tab at a time, and the creature is the part that a player looks for.",
    },
    {
      id: "casting",
      title: "What does the Spellcasting box say when the character cannot cast?",
      body: "In each version the slots still work, and Cast in the Spells panel is disabled with the reason.",
      options: [
        {
          key: "a",
          label: "A few words in its label row",
          detail: "You see it before you open a spell, and nothing moves. The spells look as usual.",
          variant: "cast-row",
        },
        {
          key: "b",
          label: "Nothing",
          detail: "The box stays the same. You find out only when you open a spell.",
          variant: "cast-panel",
        },
        {
          key: "c",
          label: "Muted spells with the reason at the top",
          detail: "It is the clearest. The line moves the boxes below it, and the spells are harder to read.",
          variant: "cast-muted",
        },
      ],
      recommended: "a",
      why: "It gives the answer early, and a druid can still read a spell such as Moonbeam that stays on in the form.",
    },
    {
      id: "texts",
      title: "Which of these new texts are right?",
      options: [],
      texts: [
        { id: "own-value", where: "The small popup at a marked number", text: "Your own: +2", variant: "mark-star" },
        { id: "own-hp-text", where: "The end of the label row of the Hit Points box", text: "Own 32 / 33", variant: "hp-row" },
        { id: "ac-title", where: "The title of the menu of the Armor Class box in a form", text: "Show AC for (your own 14)", variant: "bear" },
        { id: "no-casting", where: "The label row of the Spellcasting box", text: "No casting in this form", variant: "cast-row" },
        {
          id: "reason-wild-shape",
          where: "Under the disabled Cast, in Wild Shape",
          text: "You cannot cast spells in Wild Shape before druid level 18.",
          variant: "cast-row",
        },
        {
          id: "reason-spell",
          where: "Under the disabled Cast, in the three Polymorph spells",
          text: "You cannot cast spells in this form.",
          variant: "polymorph",
        },
        { id: "change-undone", where: "The note after Undo of Change form", text: "Change undone.", variant: "dragon" },
      ],
    },
  ],
};
