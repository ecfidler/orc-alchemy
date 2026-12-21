// PROTOTYPE (ORC-548), throwaway: the sample of the prototype kit. Copy this folder to start a prototype (../README.md).
import "../kit/proto.css";
import { mountPrototype, type PrototypeDefinition } from "../kit/index.ts";
import { AddInDialog, AddOnTop, Today } from "./variants.tsx";

const definition: PrototypeDefinition = {
  ticket: "ORC-548",
  title: "Sample: where the Add button goes",
  slug: "sample",
  question: "Where does the Add button of a gear list go, so that a new item is quick to add on the desktop and on a phone?",
  groups: [
    {
      label: "Now",
      variants: [{ id: "today", label: "Today", today: true, note: "The button is under the list.", render: () => <Today /> }],
    },
    {
      label: "Place",
      variants: [
        { id: "top", label: "A: on top", note: "The field and the button are above the list. On a phone the list has one column.", render: () => <AddOnTop /> },
        {
          id: "dialog",
          label: "B: in a dialog",
          note: "The button opens a dialog with the field. The link #dialog--open opens it with a name typed.",
          states: { open: { dialog: true, draft: "Rope, hempen (50 feet)" } },
          render: () => <AddInDialog />,
        },
      ],
    },
  ],
  // A decision round in the page (ORC-549). A thread can also write a round to the database of the Artifact (../README.md).
  rounds: [
    {
      id: "sample-round-1",
      title: "Sample round: the Add button",
      ticket: "ORC-548",
      background: ["The gear list has an Add button under the list today. Two places are drawn: on top, and in a dialog."],
      questions: [
        {
          id: "q1",
          title: "Where does the Add button go?",
          options: [
            { key: "a", label: "On top of the list", detail: "The field and the button are always there.", variant: "top" },
            { key: "b", label: "In a dialog", detail: "The button opens a dialog with the field.", variant: "dialog" },
            { key: "c", label: "Keep it under the list", variant: "today" },
          ],
          recommended: "a",
          why: "A new item takes one step, and the button does not move when the list grows.",
        },
        {
          id: "q2",
          title: "What does the field say before you type?",
          body: "An open question: write the text in the note.",
          options: [],
          variants: ["top", "dialog"],
        },
        {
          id: "q3",
          title: "The new texts",
          body: "The texts that a user reads in the two new places. Approve, change or remove each one.",
          options: [],
          texts: [
            { id: "placeholder", where: "Field, before you type", text: "Name of the item", variant: "top" },
            { id: "dialog-title", where: "Title of the dialog", text: "Add an item", variant: "dialog" },
            { id: "empty", where: "Under an empty list", text: "No items yet. Add one with the field above.", variant: "top" },
          ],
          why: "Each text says what to do in a few plain words.",
        },
      ],
    },
  ],
};

mountPrototype(definition);
