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
};

mountPrototype(definition);
