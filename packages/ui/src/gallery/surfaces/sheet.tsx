// The gallery sections of the parts of a sheet box (ORC-472): the tab row on a rule (TabRow), the group part (GroupPart)
// and the letter mark (LetterMark); and the closed rows (ORC-473): the chevron (ChevronButton) on each row that closes.
import { useId, useState } from "react";
import { ChevronButton } from "../../ChevronButton.tsx";
import { GroupPart } from "../../GroupPart.tsx";
import { LetterMark } from "../../LetterMark.tsx";
import { CostButton, ResourceGroup, ResourceOption } from "../../Resource.tsx";
import { TabRow, type TabRowTab, tabRowOpenId } from "../../TabRow.tsx";
import { tapeStyle } from "../../tape-style.ts";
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

/** A name that is longer than the 128px of the other tabs. */
const LONG_TAB: TabRowTab = { ...tab("Recipes of the summer garden"), full: true };
const WITH_FULL = [...FEW.slice(0, 1), LONG_TAB, ...FEW.slice(1)];

/** A tab row with a panel that it names, in a box of the width of a sheet column. */
function RowExample({ label, tabs, start, line }: { label: string; tabs: readonly TabRowTab[]; start: string; line?: "tape" }) {
  const [value, setValue] = useState(start);
  const panelId = useId();
  const open = tabs.find((t) => t.id === value);
  return (
    <Example label={label} className="w-full max-w-[640px]">
      <TabRow label="Shelves" tabs={tabs} value={value} onChange={setValue} panelId={panelId} line={line} />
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
      <RowExample label="A tab with its full name" tabs={WITH_FULL} start={LONG_TAB.id} />
      <div style={tapeStyle("stars", "blue")}>
        <RowExample label="A strip of tape under the open tab" tabs={FEW} start="all" line="tape" />
      </div>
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

/** The open state of the rows of one example, by name; each row is open at first, or closed when `closed` names it. */
function useClosed(closed: readonly string[] = []) {
  const [shut, setShut] = useState<ReadonlySet<string>>(() => new Set(closed));
  return (name: string) => ({
    open: !shut.has(name),
    onOpenChange: (open: boolean) =>
      setShut((last) => {
        const next = new Set(last);
        if (open) next.delete(name);
        else next.add(name);
        return next;
      }),
  });
}

const QUICK = <LetterMark letter="Q" label="Quick" />;
const noSpend = () => {};

/** A resource group whose bubble and options close, open or closed at first. */
function ClosingGroup({ closed }: { closed?: readonly string[] }) {
  const row = useClosed(closed);
  return (
    <ResourceGroup
      title="Steam"
      tag="Short break"
      pool={20}
      unit="Steam points"
      facts={[{ label: "Tank", value: "20 points" }]}
      options={
        <>
          <ResourceOption name="Vent" mark={QUICK} cost={<CostButton name="Vent" cost={1} left={20} onSpend={noSpend} />} {...row("Vent")}>
            Let out a short jet of steam.
          </ResourceOption>
          <ResourceOption name="Glide" cost={<CostButton name="Glide" cost={2} left={20} onSpend={noSpend} />} {...row("Glide")}>
            Move twice as far for one minute.
          </ResourceOption>
        </>
      }
      {...row("Steam")}
    >
      The points of the tank fuel the options of this group.
    </ResourceGroup>
  );
}

function ClosedRowExamples() {
  const [open, setOpen] = useState(true);
  const [openUp, setOpenUp] = useState(false);
  const row = useClosed(["Short pause"]);
  const group = useClosed(["Ways to serve"]);
  return (
    <Examples stack>
      <Example label="The chevron alone">
        <ChevronButton name="Lamp" open={open} onOpenChange={setOpen}>
          <b>Lamp</b>
        </ChevronButton>
      </Example>
      <Example label="The chevron of a row that opens upward">
        <ChevronButton name="Lamp shades" open={openUp} onOpenChange={setOpenUp} opensUp>
          <b>Lamp shades</b>
        </ChevronButton>
      </Example>
      <Example label="A use bubble, open and closed" className="grid w-full max-w-[520px] gap-2.5">
        <UseBubble title="Long pause" mark={QUICK} tag="Each morning" uses={2} spent={1} {...row("Long pause")}>
          Rest for a long moment and go on.
        </UseBubble>
        <UseBubble title="Short pause" mark={QUICK} tag="Each morning" uses={2} spent={1} {...row("Short pause")}>
          Rest for a moment and go on.
        </UseBubble>
      </Example>
      <Example label="A resource group, open, with options that close" className="w-full max-w-[520px]">
        <ClosingGroup closed={["Glide"]} />
      </Example>
      <Example label="A closed resource group: the bubble with its name and count" className="w-full max-w-[520px]">
        <ClosingGroup closed={["Steam"]} />
      </Example>
      <Example label="A group part, open and closed: a closed group shows only its heading" className="grid w-full max-w-[520px] gap-2.5">
        <GroupPart heading="Ways to brew" {...group("Ways to brew")}>
          <ResourceOption name="Steep" {...group("Steep")}>
            Steep the leaves for three minutes.
          </ResourceOption>
        </GroupPart>
        <GroupPart heading="Ways to serve" {...group("Ways to serve")}>
          <ResourceOption name="Over ice">Fill the glass with ice first.</ResourceOption>
        </GroupPart>
      </Example>
    </Examples>
  );
}

export const SHEET_SECTIONS: readonly GallerySection[] = [
  { id: "tab-row", title: "Tab row", shows: ["TabRow"], Body: TabRowExamples },
  { id: "group-part", title: "Group part", shows: ["GroupPart"], Body: GroupPartExamples },
  { id: "letter-mark", title: "Letter mark", shows: ["LetterMark"], Body: LetterMarkExamples },
  { id: "closed-rows", title: "Closed rows", shows: ["ChevronButton", "ClosingName"], Body: ClosedRowExamples },
];
