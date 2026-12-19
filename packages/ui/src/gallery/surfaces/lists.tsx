// The gallery sections of the parts that list items or lay out a page (ORC-417): ListPanel, ListRow, Table, Tabs,
// StepRail with LeftMark, the flag tabs, and the skip button.
import { useRef, useState } from "react";
import { Button } from "../../Button.tsx";
import { ListPanel, type ListPanelItem } from "../../ListPanel.tsx";
import { ListRow } from "../../ListRow.tsx";
import { type FlagColor, FlagTab, FlagTabs, SkipButton } from "../../Shell.tsx";
import { LeftMark, type RailStep, StepRail } from "../../StepRail.tsx";
import { NoteCount } from "../../StuckNote.tsx";
import { Table, type TableColumn, type TableSort } from "../../Table.tsx";
import { type Tab, Tabs } from "../../Tabs.tsx";
import { Example, Examples, type GallerySection } from "../parts.tsx";

const FLAG_COLORS: readonly FlagColor[] = ["yellow", "blue", "green", "orange", "purple"];

const RECIPES: ListPanelItem<string>[] = [
  { value: "jam", label: "Plum jam", aside: "Summer" },
  { value: "pie", label: "Apple pie", aside: "Autumn" },
  { value: "tart", label: "Pear tart", aside: "Autumn" },
  { value: "salad", label: "Melon salad", aside: "Summer" },
  { value: "cake", label: "Lemon cake", aside: "Spring", unavailable: "The shop has no lemons" },
  { value: "soup", label: "Cherry soup", aside: "Summer" },
  { value: "bread", label: "Fig bread", aside: "Winter" },
  { value: "juice", label: "Grape juice", aside: "Autumn" },
  // A long name and a long aside: the aside is under the name, and the name keeps the width of the row (ORC-429).
  { value: "stew", label: "Slow-cooked Mountain Lamb Stew with Rosemary Dumplings", aside: "Winter Feasts of the Northern Valleys" },
];

function RecipeDetail({ item }: { item: ListPanelItem<string> }) {
  return (
    <>
      <p className="text-lg font-medium">{item.label}</p>
      <p className="mt-2">From the collection {item.aside}. It takes about 40 minutes and makes 6 parts.</p>
    </>
  );
}

function RecipeAction({ item, onPick }: { item: ListPanelItem<string>; onPick: (value: string) => void }) {
  return item.unavailable ? (
    <span className="text-sm text-ink-muted">{item.unavailable}</span>
  ) : (
    <Button variant="solid" onClick={() => onPick(item.value)}>
      {`Choose ${item.label}`}
    </Button>
  );
}

function ListPanelExamples() {
  const [picked, setPicked] = useState<string | null>("pie");
  return (
    <Examples stack>
      <Example label="Search, a picked item, a locked item and a fixed row: click a row to make it current">
        <ListPanel
          label="Recipes"
          items={RECIPES}
          picked={picked}
          search={{ placeholder: `Search ${RECIPES.length} recipes` }}
          fixedRow={{ value: "new", label: "New recipe", icon: "plus" }}
          detail={(item) => (item.value === "new" ? <p>Write a recipe of your own.</p> : <RecipeDetail item={item} />)}
          action={(item) => <RecipeAction item={item} onPick={setPicked} />}
          emptyText="Select a recipe to read about it."
        />
      </Example>
      <Example label="Before a click">
        <ListPanel
          label="More recipes"
          items={RECIPES.slice(0, 4)}
          detail={(item) => <RecipeDetail item={item} />}
          action={(item) => <RecipeAction item={item} onPick={() => {}} />}
          emptyText="Select a recipe to read about it."
        />
      </Example>
    </Examples>
  );
}

function ListRowExamples() {
  const [current, setCurrent] = useState("oslo");
  const rows = [
    { value: "lisbon", label: "Lisbon", end: "Portugal" },
    { value: "oslo", label: "Oslo", end: "Norway" },
    { value: "lima", label: "Lima", end: "Peru" },
  ];
  return (
    <Examples>
      <Example label="Rows with an end part; one is current" className="w-full max-w-sm">
        <ul className="border-t border-rule">
          {rows.map((row) => (
            <li key={row.value}>
              <ListRow className="px-2 py-1.5" aria-current={row.value === current ? "true" : undefined} onClick={() => setCurrent(row.value)}>
                <span>{row.label}</span>
                <span className="text-sm">{row.end}</span>
              </ListRow>
            </li>
          ))}
        </ul>
      </Example>
      <Example label="The tint look of the current row, where the ink fill would read as a pick" className="w-full max-w-sm">
        <ul className="border-t border-rule">
          {rows.map((row) => (
            <li key={row.value}>
              <ListRow
                currentLook="tint"
                className="px-2 py-1.5"
                aria-current={row.value === current ? "true" : undefined}
                onClick={() => setCurrent(row.value)}
              >
                <span className={row.value === current ? "font-semibold" : undefined}>{row.label}</span>
                <span className="text-sm">{row.end}</span>
              </ListRow>
            </li>
          ))}
        </ul>
      </Example>
      <Example label="Disabled, and still in the Tab order" className="w-full max-w-sm">
        <ul className="border-t border-rule">
          <li>
            <ListRow className="px-2 py-1.5" disabled focusableWhenDisabled>
              <span>Hanoi</span>
              <span className="text-sm">Closed</span>
            </ListRow>
          </li>
        </ul>
      </Example>
    </Examples>
  );
}

type Fruit = { name: string; color: string; weight: number; each: number; box: number; origin: string };

const FRUIT_ROWS: Fruit[] = [
  { name: "Apple", color: "Red", weight: 180, each: 0.4, box: 9.5, origin: "Chile" },
  { name: "Banana", color: "Yellow", weight: 120, each: 0.25, box: 6, origin: "Ecuador" },
  { name: "Cherry", color: "Dark red", weight: 8, each: 0.05, box: 12, origin: "Turkey" },
  { name: "Kiwi", color: "Brown", weight: 75, each: 0.3, box: 8, origin: "New Zealand" },
  { name: "Mango", color: "Orange", weight: 300, each: 1.2, box: 18, origin: "India" },
];

const money = (n: number) => n.toFixed(2);

const PLAIN_COLUMNS: TableColumn<Fruit>[] = [
  { key: "name", heading: "Fruit", cell: (row) => row.name, sortable: true },
  { key: "color", heading: "Color", cell: (row) => row.color },
  { key: "weight", heading: "Weight", cell: (row) => `${row.weight} g`, sortable: true, align: "end", nowrap: true },
  { key: "origin", heading: "Origin", cell: (row) => row.origin, hideNarrow: true },
];

const GROUP_COLUMNS: TableColumn<Fruit>[] = [
  { key: "name", heading: "Fruit", cell: (row) => row.name },
  { key: "color", heading: "Color", cell: (row) => row.color, nowrap: true },
  { key: "each", heading: "Each", cell: (row) => money(row.each), group: "Price", align: "end" },
  { key: "box", heading: "Box", cell: (row) => money(row.box), group: "Price", align: "end" },
  { key: "weight", heading: "Weight", cell: (row) => `${row.weight} g`, align: "end", nowrap: true },
  { key: "origin", heading: "Origin", cell: (row) => row.origin, nowrap: true },
];

// Columns that fit their content keep the controls of a row at its end, and a column with a width keeps its place (ORC-491).
const ACTION_COLUMNS: TableColumn<Fruit>[] = [
  { key: "name", heading: "Fruit", cell: (row) => row.name },
  { key: "color", heading: "Color", cell: (row) => row.color, width: "6rem", hideNarrow: true },
  { key: "weight", heading: "Weight", cell: (row) => `${row.weight} g`, align: "end", fit: true },
  {
    key: "remove",
    heading: <span className="sr-only">Remove</span>,
    fit: true,
    cell: (row) => (
      <Button variant="link" icon="trash" aria-label={`Remove ${row.name}`}>
        Remove
      </Button>
    ),
  },
];

function sorted(rows: Fruit[], sort: TableSort) {
  const by = sort.column === "weight" ? (a: Fruit, b: Fruit) => a.weight - b.weight : (a: Fruit, b: Fruit) => a.name.localeCompare(b.name);
  const out = [...rows].sort(by);
  return sort.direction === "ascending" ? out : out.reverse();
}

function TableExamples() {
  const [sort, setSort] = useState<TableSort>({ column: "name", direction: "ascending" });
  return (
    <Examples stack>
      <Example label="Sort buttons, a heading row that sticks, Origin hides when narrow">
        <Table
          aria-label="Fruit by weight"
          columns={PLAIN_COLUMNS}
          rows={sorted(FRUIT_ROWS, sort)}
          rowKey={(row) => row.name}
          sort={sort}
          onSort={setSort}
          stickyHead
        />
      </Example>
      <Example label="A group heading, and a scroll with the first column in place">
        <Table aria-label="Fruit prices" columns={GROUP_COLUMNS} rows={FRUIT_ROWS} rowKey={(row) => row.name} scroll />
      </Example>
      <Example label="Columns that fit their content at the end of the row, and a column with a width">
        <Table aria-label="Fruit to remove" columns={ACTION_COLUMNS} rows={FRUIT_ROWS} rowKey={(row) => row.name} />
      </Example>
      <Example label="No rows">
        <Table aria-label="Fruit in the basket" columns={PLAIN_COLUMNS} rows={[]} rowKey={(row) => row.name} />
      </Example>
    </Examples>
  );
}

/** The name of a color with a capital first letter, for example "Red". */
const capitalized = (color: string) => color[0].toUpperCase() + color.slice(1);

const TABS: Tab[] = FLAG_COLORS.map((color) => ({
  value: color,
  label: capitalized(color),
  color,
  content: <p className="py-3">The {color} tab is open. Left and Right move between the tabs.</p>,
}));

function TabsExample() {
  return (
    <Examples stack>
      <Example label="A tab of each flag color">
        <Tabs label="Colors" tabs={TABS} />
      </Example>
    </Examples>
  );
}

const STEPS: RailStep[] = [
  { value: "start", label: "Start" },
  { value: "colors", label: "Colors", left: 2 },
  { value: "sizes", label: "Sizes", over: 1 },
  { value: "both", label: "Shapes", left: 1, over: 2 },
  { value: "notes", label: "Notes", dimmed: true },
  { value: "finish", label: "Finish" },
];

function MarkHeading({ name, left, success = false }: { name: string; left: number; success?: boolean }) {
  return (
    <h3 className="flex w-60 max-w-full items-center gap-2 font-sans text-[13px] font-semibold">
      <span>
        {name}
        {/* A comma that does not show, so a screen reader reads "Colors, 2 left". */}
        <span className="sr-only">,</span>
      </span>
      <span className="flex-1" />
      <LeftMark left={left} success={success} />
    </h3>
  );
}

function StepRailExamples() {
  const [current, setCurrent] = useState("colors");
  const [left, setLeft] = useState(2);
  return (
    <Examples stack>
      <Example label="Steps with no mark, picks left, picks to remove, both, and dimmed">
        <StepRail label="Order steps" steps={STEPS} current={current} onStepChange={setCurrent} />
      </Example>
      <Example label="In a narrow column: the row scrolls sideways, with the scroll cue on each side with more steps">
        <div className="max-w-[320px]">
          <StepRail label="Order steps, narrow" steps={STEPS} current={current} onStepChange={setCurrent} />
        </div>
      </Example>
      <Example label="LeftMark: picks left, picks to remove, done, done in green">
        <div className="flex flex-col gap-2">
          <MarkHeading name="Colors" left={2} />
          <MarkHeading name="Sizes" left={-1} />
          <MarkHeading name="Shapes" left={0} />
          <MarkHeading name="Tools" left={0} success />
        </div>
      </Example>
      <Example label="NoteCount: a mark on a button, with the count in words in its name">
        <div className="flex flex-wrap gap-2">
          <Button aria-label="Sizes, 2 picks left">
            Sizes
            <NoteCount>2</NoteCount>
          </Button>
          <Button aria-label="Colors, remove 1 pick">
            Colors
            <NoteCount tone="failed">Remove 1</NoteCount>
          </Button>
        </div>
      </Example>
      <Example label="LeftMark that changes; the heading does not move">
        <MarkHeading name="Fruit" left={left} />
        <div className="mt-2 flex flex-wrap gap-2">
          <Button size="small" onClick={() => setLeft((n) => n - 1)}>
            Pick one
          </Button>
          <Button size="small" onClick={() => setLeft((n) => n + 1)}>
            Take one back
          </Button>
        </div>
      </Example>
    </Examples>
  );
}

function SkipButtonExample() {
  const end = useRef<HTMLButtonElement>(null);
  return (
    <Examples stack>
      <Example label="Tab into the box: the button shows under the title, and it puts the focus on Next">
        <div className="flex flex-col items-start gap-10">
          <div className="relative">
            <h4 className="font-display text-[20px]">Equipment</h4>
            <SkipButton local onSkip={() => end.current?.focus()}>
              Skip to Next
            </SkipButton>
          </div>
          <Button ref={end}>Next: Description</Button>
        </div>
      </Example>
    </Examples>
  );
}

function FlagTabsExample() {
  const [current, setCurrent] = useState<FlagColor>("yellow");
  return (
    <Examples stack>
      <Example label="A flag of each color; one is the current page">
        {/* In the app, the tabs are in the left rail of the shell. The box gives them a width like that rail. */}
        <div className="w-48 max-w-full">
          <FlagTabs label="Pages">
            {FLAG_COLORS.map((color) => (
              <FlagTab
                key={color}
                color={color}
                current={color === current}
                // biome-ignore lint/a11y/useValidAnchor: a flag tab is a link, as in the app; the package has no router, so the click sets the current tab.
                render={<a href="#flag-tabs" onClick={() => setCurrent(color)} />}
              >
                {capitalized(color)}
              </FlagTab>
            ))}
          </FlagTabs>
        </div>
      </Example>
    </Examples>
  );
}

export const LIST_SECTIONS: readonly GallerySection[] = [
  { id: "list-panel", title: "List panel", shows: ["ListPanel"], Body: ListPanelExamples },
  { id: "list-row", title: "List row", shows: ["ListRow"], Body: ListRowExamples },
  { id: "table", title: "Table", shows: ["Table"], Body: TableExamples },
  { id: "tabs", title: "Tabs", shows: ["Tabs"], Body: TabsExample },
  { id: "step-rail", title: "Step rail, left mark and note count", shows: ["StepRail", "LeftMark", "NoteCount"], Body: StepRailExamples },
  { id: "flag-tabs", title: "Flag tabs", shows: ["FlagTabs", "FlagTab"], Body: FlagTabsExample },
  { id: "skip-button", title: "Skip button", shows: ["SkipButton"], Body: SkipButtonExample },
];
