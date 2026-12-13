// The gallery sections of the parts of a sheet box (ORC-472): the tab row on a rule (TabRow), the group part (GroupPart)
// and the letter mark (LetterMark).
import { useId, useState } from "react";
import { GroupPart } from "../../GroupPart.tsx";
import { LetterMark } from "../../LetterMark.tsx";
import { ResourceOption } from "../../Resource.tsx";
import { TabRow, type TabRowTab, tabRowOpenId } from "../../TabRow.tsx";
import { UseBubble } from "../../UseBubble.tsx";
import { Example, Examples, type GallerySection } from "../parts.tsx";

const tab = (label: string): TabRowTab => ({ id: label.toLowerCase().replaceAll(" ", "-"), label });

const FEW = ["All", "Recipes", "Pantry", "Garden"].map(tab);

// Twelve tabs, and one name of 29 characters, so the row has a More menu and a cut name.
const MANY = [
  "All",
  "Recipes",
  "Pantry",
  "The very long name of a shelf",
  "Garden",
  "Cellar",
  "Bakery",
  "Spices",
  "Preserves",
  "Tea shelf",
  "Market list",
  "Other",
].map(tab);

/** A tab row with a panel that it names, in a box of the width of a sheet column. */
function RowExample({ label, tabs, start }: { label: string; tabs: readonly TabRowTab[]; start: string }) {
  const [value, setValue] = useState(start);
  const panelId = useId();
  const open = tabs.find((t) => t.id === value);
  return (
    <Example label={label} className="w-full max-w-[640px]">
      <TabRow label="Shelves" tabs={tabs} value={value} onChange={setValue} panelId={panelId} />
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a tab panel takes the focus after its tab, as the ARIA tabs pattern says. */}
      <div id={panelId} role="tabpanel" aria-labelledby={tabRowOpenId(panelId)} tabIndex={0} className="py-3 text-sm">
        The entries of {open?.label}.
      </div>
    </Example>
  );
}

function TabRowExamples() {
  return (
    <Examples stack>
      <RowExample label="Few tabs" tabs={FEW} start="all" />
      <RowExample label="Twelve tabs and a long name: a More menu" tabs={MANY} start="recipes" />
      <RowExample label="The open tab is in the menu" tabs={MANY} start="other" />
    </Examples>
  );
}

function GroupPartExamples() {
  return (
    <Examples>
      <Example label="A heading and its parts" className="w-full max-w-[420px]">
        <GroupPart heading="Ways to brew">
          <p>Steep the leaves for three minutes.</p>
          <p>Pour the water over a cloth filter.</p>
          <p>Leave the jar in the sun for an afternoon.</p>
        </GroupPart>
      </Example>
      <Example label="Options with a mark" className="w-full max-w-[420px]">
        <GroupPart heading="Ways to serve">
          <ResourceOption name="Over ice" mark={<LetterMark letter="Q" label="Quick" />}>
            Fill the glass with ice first.
          </ResourceOption>
          <ResourceOption name="With honey">Stir in one spoon.</ResourceOption>
        </GroupPart>
      </Example>
    </Examples>
  );
}

function LetterMarkExamples() {
  return (
    <Examples>
      <Example label="Alone">
        <span className="flex gap-2">
          <LetterMark letter="Q" label="Quick" />
          <LetterMark letter="QS" label="Quick step" />
          <LetterMark letter="W" label="Wait" />
        </span>
      </Example>
      <Example label="After the name of an option" className="w-full max-w-[420px]">
        <ResourceOption name="Whistle" mark={<LetterMark letter="QS" label="Quick step" />}>
          Sound the whistle once.
        </ResourceOption>
      </Example>
      <Example label="After the title of a use bubble" className="w-full max-w-[420px]">
        <UseBubble title="Short pause" mark={<LetterMark letter="W" label="Wait" />} uses={2} spent={1}>
          Rest for a moment and go on.
        </UseBubble>
      </Example>
    </Examples>
  );
}

export const SHEET_SECTIONS: readonly GallerySection[] = [
  { id: "tab-row", title: "Tab row", shows: ["TabRow"], Body: TabRowExamples },
  { id: "group-part", title: "Group part", shows: ["GroupPart"], Body: GroupPartExamples },
  { id: "letter-mark", title: "Letter mark", shows: ["LetterMark"], Body: LetterMarkExamples },
];
