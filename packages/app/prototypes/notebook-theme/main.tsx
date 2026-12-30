// PROTOTYPE, throwaway: ways to make the paper look stronger, and to widen it to a notebook.
import "../kit/proto.css";
import "./notebook.css";
import "./pages.css";
import { mountPrototype, type PrototypeDefinition } from "../kit/index.ts";
import { Drawer } from "./Drawer.tsx";
import { CharactersPage, HomePage } from "./HomePage.tsx";
import { DescriptionPage, PreferencesPage } from "./LookPage.tsx";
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
          note: "Your mix after the third round. Inspiration is the sticker of The Star: click its box to put it on and take it off. Hover or click an ability to run the highlighter over its save and its skills. The photo shows only for a character with an image link, which here are the wizard and the druid.",
          render: () => <SheetPage preset="pick" />,
        },
        {
          id: "markers",
          label: "E: Conditions as tabs",
          note: "The look that you settled on: D, with the conditions as the page markers of the menu. The X is in the darker end. Add conditions with the button to see the other colors, and switch to D to compare the stickers.",
          render: () => <SheetPage preset="markers" />,
        },
        {
          id: "no-tape-ink",
          label: "E, tape off: ink line",
          note: "E with the tape turned off in Preferences. The open tab of Features & traits has the ink line of today.",
          render: () => <SheetPage preset="noTapeInk" />,
        },
        {
          id: "no-tape-color",
          label: "E, tape off: color line",
          note: "E with the tape turned off in Preferences. The open tab of Features & traits has a plain line in the accent color.",
          render: () => <SheetPage preset="noTapeColor" />,
        },
      ],
    },
    {
      label: "Controls",
      variants: [
        {
          id: "style-popups",
          label: "Description: buttons",
          note: "The new group Sheet style in the Description step. Each of the three choices is a button that opens its options. The sample below them changes at once. Change the class to see that a choice you did not make follows it.",
          render: () => <DescriptionPage form="popup" />,
        },
        {
          id: "style-open",
          label: "Description: all open",
          note: "The same group with every option on the page.",
          render: () => <DescriptionPage form="open" />,
        },
        {
          id: "preferences",
          label: "Preferences",
          note: "Two checkboxes under the Theme select. The dots change on this page. The tape changes on the sample at the bottom.",
          render: () => <PreferencesPage />,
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
          note: "Each character has the tape of its class, and its photo when it has an image link, or else the sticker of its class. The class from a pack has kraft tape. Compare rows and cards.",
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
