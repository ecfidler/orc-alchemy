// PROTOTYPE, throwaway: ways to make the paper look stronger, and to widen it to a notebook.
import "../kit/proto.css";
import "./notebook.css";
import "./pages.css";
import { mountPrototype, type PrototypeDefinition } from "../kit/index.ts";
import { Drawer } from "./Drawer.tsx";
import { CharactersPage, HomePage } from "./HomePage.tsx";
import { LoadingPage, NewIconsPage } from "./NewIcons.tsx";
import { rounds } from "./round.ts";
import { SheetPage } from "./SheetPage.tsx";

const definition: PrototypeDefinition = {
  ticket: "Exploration",
  title: "Notebook theme",
  slug: "notebook-theme",
  question:
    "How far does the paper look go toward a notebook, and where does the new color come from? Each look is a set of switches, so turn any element on or off.",
  groups: [
    {
      label: "Sheet",
      variants: [
        {
          id: "today",
          label: "Today",
          today: true,
          note: "The real sheet of the app. The switches start all off, so you can add one element at a time.",
          render: () => <SheetPage preset="today" />,
        },
        {
          id: "pencils",
          label: "A: Colored pencils",
          note: "Still only paper. The color comes from pencils: a color for each ability, damage words in color, spent slots crossed out. It adds no objects and moves nothing.",
          render: () => <SheetPage preset="pencils" />,
        },
        {
          id: "notebook",
          label: "B: Notebook",
          note: "Recommended. Dotted paper with cut-out boxes taped on it. The tape, the photo and the highlighter take the color of the class, so change the character to see a different sheet. Conditions and inspiration are stickers.",
          render: () => <SheetPage preset="notebook" />,
        },
        {
          id: "scrapbook",
          label: "C: Scrapbook",
          note: "All of it at once, with a color for each section. This is the loud end, to see where it gets too much. The spiral binding is here only: you left out punch holes in October.",
          render: () => <SheetPage preset="scrapbook" />,
        },
        {
          id: "pick",
          label: "D: Your mix",
          note: "The mix that you sent on December 25. The photo has no paperclip now, the tape patterns are pixel art, and the doodles come from the character: change the character to see others.",
          render: () => <SheetPage preset="pick" />,
        },
        {
          id: "second",
          label: "E: With labels and tabs",
          note: "D with the second round of the tape labels and the tabs. A label no longer changes the divider or the size of its box. The Tabs list has three new looks, and this page starts with Paper tabs.",
          render: () => <SheetPage preset="second" />,
        },
      ],
    },
    {
      label: "Other pages",
      variants: [
        {
          id: "home",
          label: "Home",
          note: "The texts of Home today. The beta information is a blue note, and the warning to export is a yellow one. The three facts are on a taped card.",
          render: () => <HomePage />,
        },
        {
          id: "characters",
          label: "Characters",
          note: "Each character has the sticker and the tape of its class. The class from a pack has kraft tape. Compare rows and cards.",
          render: () => <CharactersPage />,
        },
      ],
    },
    {
      label: "Elements",
      variants: [
        {
          id: "drawer",
          label: "The drawer",
          note: "Each element alone, with the one job that it would have. Margin doodles shows what each doodle comes from, and Tabs shows the looks next to each other.",
          render: () => <Drawer />,
        },
        {
          id: "icons",
          label: "New icons",
          note: "67 new icons on the grid of the app icons: 22 for the major arcana, now in a third round, 33 things and creatures, and 12 for the margin doodles. See them as stickers, in ink, or at the real size of 16 pixels.",
          render: () => <NewIconsPage />,
        },
        {
          id: "loading",
          label: "Loading",
          note: "The pencil icon draws the line that is in its own sprite, and the dice icon rolls 1, 2 and 3. Both move in whole pixels.",
          render: () => <LoadingPage />,
        },
      ],
    },
  ],
  rounds,
};

mountPrototype(definition);
