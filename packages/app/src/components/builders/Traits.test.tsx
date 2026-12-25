// The shared feature list (Traits): the uses control of each feature, its
// preview, and delete with confirmation (ORC-204). A harness renders Traits
// on a record in state, as a form does; the last record is in `current`.
import { answerConfirmDialog, optionNames, pickOption } from "@orc-alchemy/ui/testing";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeAll, expect, test } from "vitest";
import { loadEngine2014 } from "../../engine/engine-2014.ts";
import { type FeatureList, Traits } from "./feature-fields.tsx";
import { editor, type ItemRecord } from "./fields.tsx";
import { press } from "./test-picks.ts";

beforeAll(() => loadEngine2014());
afterEach(cleanup);

const LONG = "~:orcpub.dnd.e5.units/long-rest";

let current: ItemRecord = {};
function Harness({ start, levelName = null, list }: { start: ItemRecord; levelName?: string | null; list?: FeatureList }) {
  const [record, setRecord] = useState(start);
  current = record;
  return <Traits edit={editor(record, setRecord)} levelName={levelName} list={list} />;
}
const renderTraits = (traits: ItemRecord[], levelName: string | null = null) => {
  const start = { "~:name": "Tidecaller", "~:traits": traits };
  current = start;
  render(<Harness start={start} levelName={levelName} />);
  return start;
};
const trait = (i = 0) => (current["~:traits"] as ItemRecord[])[i];
const frequency = (i = 0) => trait(i)["~:frequency"];

const combobox = (name: string) => screen.getByRole("combobox", { name });
const choose = (name: string, option: string | RegExp) => pickOption(combobox(name), option);
const segments = (group: string) => within(screen.getByRole("group", { name: group })).getAllByRole("button");
const segmentTexts = (group: string) => segments(group).map((b) => b.textContent);
const pressedSegment = (group: string) => segments(group).find((b) => b.getAttribute("aria-pressed") === "true")?.textContent ?? null;
/** The preview of feature n. The preview of a feature with no uses is one closed line (ORC-489): this opens it first. */
const preview = (n = 1) => {
  const closed = screen.queryByRole("button", { name: `Feature ${n} preview, closed` });
  if (closed) fireEvent.click(closed);
  return screen.getByRole("group", { name: `Feature ${n} preview` });
};
/** The section heading and the bubble or plain feature in the preview. */
// The title of the sheet section in the preview. It is not a heading of the page (ORC-489).
const previewSection = (n = 1) => preview(n).querySelector("[data-section-title]")?.textContent;
const sentence = () => screen.queryByText(/^Uses equal/)?.textContent ?? null;

test("None: no fields and no rest; the preview shows a plain feature; nothing is written", () => {
  const start = renderTraits([{ "~:name": "Hold Breath", "~:description": "You can hold your breath for 1 hour." }]);
  expect(segmentTexts("Feature 1 Interactivity")).toEqual(["None", "Fixed", "Scaled", "By level"]);
  expect(pressedSegment("Feature 1 Interactivity")).toBe("None");
  expect(screen.queryByRole("combobox", { name: "Feature 1 amount" })).toBeNull();
  expect(screen.queryByRole("combobox", { name: "Feature 1 level" })).toBeNull();
  expect(screen.queryByRole("group", { name: "Feature 1 Recharges" })).toBeNull();
  // A feature with no uses shows nothing that its fields do not show: its preview is one closed line (ORC-489).
  expect(screen.queryByRole("group", { name: "Feature 1 preview" })).toBeNull();
  expect(screen.getByRole("button", { name: "Feature 1 preview, closed" }).textContent).toBe("Preview");
  expect(previewSection()).toBe("Features, Traits, and Feats");
  expect(within(preview()).queryByRole("group", { name: "Hold Breath" })).toBeNull();
  // A plain feature: its name in bold, in the chevron button of the preview (ORC-473), and no use bubble.
  expect(within(preview()).getByRole("button", { name: "Hold Breath, open" }).closest("b")).toBeTruthy();
  expect(within(preview()).getByText("You can hold your breath for 1 hour.")).toBeTruthy();
  expect(sentence()).toBeNull();
  fireEvent.click(within(screen.getByRole("group", { name: "Feature 1 Interactivity" })).getByRole("button", { name: "None" }));
  expect(current).toBe(start);
});

test("Fixed: 1 use on a long rest, then the Amount and the rest the user picks", async () => {
  renderTraits([{ "~:name": "Brine Blessing", "~:type": "~:action" }]);
  press("Feature 1 Interactivity", "Fixed");
  expect(frequency()).toEqual({ "~:units": LONG, "~:amount": 1 });
  expect(await optionNames(combobox("Feature 1 amount"))).toEqual([...Array.from({ length: 20 }, (_, i) => String(i + 1)), "25", "30", "40", "50", "100"]);
  await choose("Feature 1 amount", "3");
  expect(frequency()).toEqual({ "~:units": LONG, "~:amount": 3 });
  expect(segmentTexts("Feature 1 Recharges")).toEqual(["Short rest", "Long rest", "Dawn", "Turn"]);
  expect(pressedSegment("Feature 1 Recharges")).toBe("Long rest");
  press("Feature 1 Recharges", "Dawn");
  expect(frequency()).toEqual({ "~:units": "~:orcpub.dnd.e5.units/day", "~:amount": 3 });
  // The preview: three circles in the Actions section, with the sheet's tag.
  expect(previewSection()).toBe("Actions");
  const bubble = within(preview()).getByRole("group", { name: "Brine Blessing" });
  expect(within(bubble).getByRole("slider", { name: "Brine Blessing" }).querySelectorAll(".ui-slot-circle")).toHaveLength(3);
  // The unit day is "Dawn" (ORC-316).
  expect(within(bubble).getByText("Dawn")).toBeTruthy();
  expect(sentence()).toBeNull();
  press("Feature 1 Interactivity", "None");
  expect(trait()).toEqual({ "~:name": "Brine Blessing", "~:type": "~:action" });
});

test("Scaled: the proficiency bonus first; Equal to has the abilities and the character level in a form that is not a class", async () => {
  renderTraits([{ "~:name": "Undertow", "~:type": "~:reaction" }]);
  press("Feature 1 Interactivity", "Scaled");
  expect(frequency()).toEqual({ "~:units": LONG, "~:amount": { "~:prof-bonus": true } });
  expect(await optionNames(combobox("Feature 1 equal to"))).toEqual([
    "Proficiency bonus",
    "Strength modifier",
    "Dexterity modifier",
    "Constitution modifier",
    "Intelligence modifier",
    "Wisdom modifier",
    "Charisma modifier",
    "Character level × n",
  ]);
  expect(await optionNames(combobox("Feature 1 plus"))).toEqual(["− 3", "− 2", "− 1", "+ 0", "+ 1", "+ 2", "+ 3", "+ 4", "+ 5"]);
  expect(await optionNames(combobox("Feature 1 minimum"))).toEqual(["None", "0", "1", "2", "3", "4", "5"]);
  // n is for a level and for the proficiency bonus (ORC-477).
  expect(combobox("Feature 1 times").textContent).toBe("1");
  expect(sentence()).toBe("Uses equal your proficiency bonus. A level 5 character gets 3.");
  expect(previewSection()).toBe("Reactions");

  // An ability sets the minimum to 1, and the user can change it.
  await choose("Feature 1 equal to", "Wisdom modifier");
  expect(frequency()).toEqual({ "~:units": LONG, "~:amount": { "~:ability": "~:wis", "~:min": 1 } });
  expect(combobox("Feature 1 minimum").textContent).toBe("1");
  await choose("Feature 1 minimum", "None");
  await choose("Feature 1 plus", "+ 2");
  expect(frequency()).toEqual({ "~:units": LONG, "~:amount": { "~:ability": "~:wis", "~:plus": 2 } });
  expect(sentence()).toBe("Uses equal your Wisdom modifier + 2. A level 5 character with 16 Wisdom gets 5.");

  await choose("Feature 1 equal to", "Character level × n");
  await choose("Feature 1 times", "2");
  expect(frequency()).toEqual({ "~:units": LONG, "~:amount": { "~:level": true, "~:times": 2, "~:plus": 2 } });
  expect(sentence()).toBe("Uses equal 2 × your character level + 2. A level 5 character gets 12.");
  // 12 uses are a pool.
  expect(within(preview()).getByRole("button", { name: /, 12 of 12 left$/ })).toBeTruthy();
});

test("in a class or subclass form the level is the class level, with its name", async () => {
  renderTraits(
    [{ "~:name": "Tidal Reserve", "~:type": "~:action", "~:frequency": { "~:units": LONG, "~:amount": { "~:level": true, "~:times": 5 } } }],
    "Paladin",
  );
  expect(combobox("Feature 1 equal to").textContent).toBe("Paladin level × n");
  expect(combobox("Feature 1 times").textContent).toBe("5");
  // A class or subclass feature has the level it is unlocked at.
  expect(combobox("Feature 1 level").textContent).toBe("Pick a level");
  // 25 is a pool, and minus spends 1.
  fireEvent.click(within(preview()).getByRole("button", { name: "Spend 1 Tidal Reserve" }));
  expect(within(preview()).getByRole("button", { name: "Tidal Reserve, 24 of 25 left" })).toBeTruthy();
});

test("Recharges: a unit from an old pack is one more segment, and a short unit shows as its rest; neither writes until the user changes the uses", async () => {
  const start = renderTraits([
    { "~:name": "Guardian Wave", "~:frequency": { "~:units": "~:orcpub.dnd.e5.units/minute", "~:amount": 1 } },
    { "~:name": "Tide Step", "~:frequency": { "~:units": "~:short-rest", "~:amount": 2 } },
    { "~:name": "Each round", "~:frequency": { "~:units": "~:round", "~:amount": 1 } },
  ]);
  expect(segmentTexts("Feature 1 Recharges")).toEqual(["Short rest", "Long rest", "Dawn", "Turn", "Minute (from the pack)"]);
  expect(pressedSegment("Feature 1 Recharges")).toBe("Minute (from the pack)");
  expect(within(preview(1)).getByText("Each minute")).toBeTruthy();
  expect(segmentTexts("Feature 2 Recharges")).toEqual(["Short rest", "Long rest", "Dawn", "Turn"]);
  expect(pressedSegment("Feature 2 Recharges")).toBe("Short rest");
  expect(within(preview(2)).getByText("Short rest")).toBeTruthy();
  expect(pressedSegment("Feature 3 Recharges")).toBe("Round (from the pack)");
  expect(current).toBe(start);

  // A change of the amount writes the full unit; a full unit from the pack stays.
  await choose("Feature 2 amount", "4");
  expect(frequency(1)).toEqual({ "~:units": "~:orcpub.dnd.e5.units/short-rest", "~:amount": 4 });
  await choose("Feature 1 amount", "2");
  expect(frequency(0)).toEqual({ "~:units": "~:orcpub.dnd.e5.units/minute", "~:amount": 2 });
  await choose("Feature 3 amount", "2");
  expect(frequency(2)).toEqual({ "~:units": "~:orcpub.dnd.e5.units/round", "~:amount": 2 });
  // Another rest takes the pack's segment away.
  press("Feature 1 Recharges", "Long rest");
  expect(frequency(0)).toEqual({ "~:units": LONG, "~:amount": 2 });
  expect(segmentTexts("Feature 1 Recharges")).toEqual(["Short rest", "Long rest", "Dawn", "Turn"]);
});

test("a stored value that is no option shows as it is", () => {
  renderTraits([
    { "~:name": "A", "~:frequency": { "~:units": LONG, "~:amount": 35 } },
    { "~:name": "B", "~:frequency": { "~:units": LONG, "~:amount": { "~:level": true, "~:times": 7, "~:plus": 9, "~:min": 8 } } },
    { "~:name": "C", "~:frequency": { "~:units": LONG } },
  ]);
  expect(combobox("Feature 1 amount").textContent).toBe("35");
  expect([combobox("Feature 2 times").textContent, combobox("Feature 2 plus").textContent, combobox("Feature 2 minimum").textContent]).toEqual([
    "7",
    "+ 9",
    "8",
  ]);
  // No amount is 1 use, as on the sheet.
  expect(combobox("Feature 3 amount").textContent).toBe("1");
  expect(within(preview(3)).getByRole("slider").querySelectorAll(".ui-slot-circle")).toHaveLength(1);
});

test("the preview: circles and the pool take clicks and save nothing; 0 uses or fewer is a plain feature", () => {
  const start = renderTraits([
    { "~:name": "Brine Blessing", "~:type": "~:b-action", "~:frequency": { "~:units": LONG, "~:amount": 2 } },
    { "~:name": "Deep Reserves", "~:frequency": { "~:units": LONG, "~:amount": 9 } },
    { "~:name": "Undertow", "~:type": "~:action", "~:frequency": { "~:units": LONG, "~:amount": { "~:ability": "~:int", "~:plus": -3 } } },
  ]);
  expect(previewSection(1)).toBe("Bonus Actions");
  const circles = within(preview(1)).getByRole("slider", { name: "Brine Blessing" });
  fireEvent.click(circles.querySelector(".ui-slot-circle")!);
  expect(circles).toHaveAttribute("aria-valuetext", "1 of 2 spent");
  fireEvent.click(within(preview(2)).getByRole("button", { name: "Spend 1 Deep Reserves" }));
  expect(within(preview(2)).getByRole("button", { name: "Deep Reserves, 8 of 9 left" })).toBeTruthy();
  // INT 16 gives +3, and - 3 makes 0: no bubble.
  expect(previewSection(3)).toBe("Actions");
  expect(within(preview(3)).queryByRole("group", { name: "Undertow" })).toBeNull();
  expect(sentence()).toBe("Uses equal your Intelligence modifier − 3. A level 5 character with 16 Intelligence gets 0.");
  expect(current).toBe(start);
});

test("the example character: the level for any scaled amount, and the score only for an ability", async () => {
  renderTraits([
    { "~:name": "Salt Sense", "~:frequency": { "~:units": LONG, "~:amount": { "~:prof-bonus": true } } },
    { "~:name": "Sea Luck", "~:frequency": { "~:units": LONG, "~:amount": { "~:ability": "~:wis", "~:min": 1 } } },
    { "~:name": "Plain", "~:frequency": { "~:units": LONG, "~:amount": 2 } },
  ]);
  expect(combobox("Feature 1 example level").textContent).toBe("5");
  expect(screen.queryByRole("combobox", { name: "Feature 1 example Wisdom score" })).toBeNull();
  expect(combobox("Feature 2 example Wisdom score").textContent).toBe("16");
  expect(screen.queryByRole("combobox", { name: "Feature 3 example level" })).toBeNull();
  await choose("Feature 1 example level", "9");
  expect(within(preview(1)).getByRole("slider").querySelectorAll(".ui-slot-circle")).toHaveLength(4);
  expect(screen.getByText(/^Uses equal your proficiency bonus/).textContent).toBe("Uses equal your proficiency bonus. A level 9 character gets 4.");
  await choose("Feature 2 example Wisdom score", "8");
  // -1 with the minimum of 1 is 1.
  expect(screen.getByText(/^Uses equal your Wisdom/).textContent).toBe(
    "Uses equal your Wisdom modifier (minimum 1). A level 5 character with 8 Wisdom gets 1.",
  );
  expect(within(preview(2)).getByRole("slider").querySelectorAll(".ui-slot-circle")).toHaveLength(1);
});

test("delete: a feature with content asks first; Cancel keeps it; an empty feature goes at once", async () => {
  renderTraits([
    { "~:name": "Hold Breath" },
    {},
    { "~:type": "~:action" },
    { "~:frequency": { "~:units": LONG, "~:amount": 1 } },
    { "~:description": "Text only." },
    { "~:type": "~:other" },
  ]);
  const remove = (n: number) => fireEvent.click(screen.getByRole("button", { name: `Delete feature ${n}` }));
  remove(1);
  expect(await answerConfirmDialog("Cancel")).toBe("Delete “Hold Breath”?");
  expect(current["~:traits"]).toHaveLength(6);
  // The empty feature and the one of type Other go with no question.
  remove(6);
  remove(2);
  expect(screen.queryByRole("alertdialog")).toBeNull();
  expect(current["~:traits"]).toEqual([
    { "~:name": "Hold Breath" },
    { "~:type": "~:action" },
    { "~:frequency": { "~:units": LONG, "~:amount": 1 } },
    { "~:description": "Text only." },
  ]);
  for (const n of [4, 3, 2]) {
    remove(n);
    expect(await answerConfirmDialog("Delete feature")).toBe("Delete this feature?");
  }
  remove(1);
  const dialog = await screen.findByRole("alertdialog");
  expect(
    within(dialog)
      .getAllByRole("button")
      .map((b) => b.textContent),
  ).toEqual(["Cancel", "Delete feature"]);
  await answerConfirmDialog("Delete feature");
  await waitFor(() => expect(current["~:traits"]).toEqual([]));
});

test("the focus after an add is the name of the new feature, and after a delete it is the next delete button, or the add button (ORC-489)", async () => {
  renderTraits([{}, {}]);
  const focused = () => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.textContent;
  fireEvent.click(screen.getByRole("button", { name: "Add a feature" }));
  await waitFor(() => expect(focused()).toBe("Feature 3 name"));
  // The feature that takes the place of the deleted one, then the last one, then the add button.
  fireEvent.click(screen.getByRole("button", { name: "Delete feature 2" }));
  await waitFor(() => expect(focused()).toBe("Delete feature 2"));
  fireEvent.click(screen.getByRole("button", { name: "Delete feature 2" }));
  await waitFor(() => expect(focused()).toBe("Delete feature 1"));
  fireEvent.click(screen.getByRole("button", { name: "Delete feature 1" }));
  await waitFor(() => expect(focused()).toBe("Add a feature"));
});

test("the shared list's title and add button; the monster's types: Other stores no type, and the preview puts a legendary action with the features", async () => {
  renderTraits([]);
  expect(screen.getByRole("group", { name: "Features" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Add a feature" })).toBeTruthy();
  cleanup();
  const list: FeatureList = {
    types: [
      ["", "Other"],
      ["~:action", "Action"],
      ["~:legendary-action", "Legendary Action"],
    ],
    legend: "Actions / features",
    add: "Add action / feature",
  };
  current = { "~:traits": [{ "~:name": "Tail Swipe", "~:type": "~:legendary-action" }] };
  render(<Harness start={current} list={list} />);
  expect(previewSection()).toBe("Features, Traits, and Feats");
  await choose("Feature 1 type", "Other");
  expect(trait()).toEqual({ "~:name": "Tail Swipe" });
  fireEvent.click(screen.getByRole("button", { name: "Add action / feature" }));
  // A feature with no type is empty: no question.
  fireEvent.click(screen.getByRole("button", { name: "Delete feature 2" }));
  expect(current["~:traits"]).toHaveLength(1);
});

test("By level and Proficiency bonus × n write the app amount, and keep an engine amount above 0 (ORC-477)", async () => {
  const APP = "~:orc-alchemy.content/amount";
  renderTraits([{ "~:name": "Tide Surge", "~:level": 3, "~:frequency": { "~:units": LONG, "~:amount": 2 } }], "Paladin");
  press("Feature 1 Interactivity", "By level");
  // The first row starts at the level of the feature, with the fixed amount.
  expect(frequency()).toEqual({ "~:units": LONG, "~:amount": 2 });
  expect(trait()[APP]).toEqual({ "~:kind": "~:table", "~:steps": [{ "~:from": 3, "~:value": 2 }] });
  fireEvent.click(within(screen.getByRole("group", { name: "Feature 1 by level" })).getByRole("button", { name: "Add a level" }));
  await choose("Feature 1 row 2 from level", "11");
  await choose("Feature 1 row 2 amount", "Unlimited");
  expect(trait()[APP]).toEqual({
    "~:kind": "~:table",
    "~:steps": [
      { "~:from": 3, "~:value": 2 },
      { "~:from": 11, "~:value": "~:unlimited" },
    ],
  });
  // The From level of a row takes only a level between the rows around it.
  expect(await optionNames(combobox("Feature 1 row 1 from level"))).toEqual(["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"]);
  // A table that starts with Unlimited keeps its first number above 0 for the engine, else 1.
  await choose("Feature 1 row 1 amount", "Unlimited");
  expect(frequency()).toEqual({ "~:units": LONG, "~:amount": 1 });
  await choose("Feature 1 row 1 amount", "4");
  expect(frequency()).toEqual({ "~:units": LONG, "~:amount": 4 });
  // The preview has an example level for a table, and shows Unlimited with no circles.
  expect(within(preview()).getByRole("slider").querySelectorAll(".ui-slot-circle")).toHaveLength(4);
  await choose("Feature 1 example level", "11");
  expect(within(preview()).getByText("Unlimited")).toBeTruthy();
  expect(within(preview()).queryByRole("slider")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Delete Feature 1 row 2" }));
  expect(tableRows()).toBe(1);

  // Scaled removes the app amount. The n of the proficiency bonus is in the app amount only.
  press("Feature 1 Interactivity", "Scaled");
  expect(trait()[APP]).toBeUndefined();
  await choose("Feature 1 times", "2");
  expect(frequency()).toEqual({ "~:units": LONG, "~:amount": { "~:prof-bonus": true } });
  expect(trait()[APP]).toEqual({ "~:kind": "~:proficiency", "~:times": 2 });
  await choose("Feature 1 plus", "+ 1");
  expect(frequency()).toEqual({ "~:units": LONG, "~:amount": { "~:prof-bonus": true, "~:plus": 1 } });
  expect(trait()[APP]).toEqual({ "~:kind": "~:proficiency", "~:times": 2, "~:plus": 1 });
  expect(sentence()).toBe("Uses equal 2 × your proficiency bonus + 1. A level 11 character gets 9.");
  expect(within(preview()).getByRole("button", { name: /, 9 of 9 left$/ })).toBeTruthy();
  await choose("Feature 1 times", "1");
  expect(trait()[APP]).toBeUndefined();
  press("Feature 1 Interactivity", "None");
  expect(trait()["~:frequency"]).toBeUndefined();
  expect(trait()[APP]).toBeUndefined();
});

const tableRows = () => screen.queryByRole("group", { name: "Feature 1 by level" })?.querySelectorAll('[aria-label$="from level"]').length ?? 0;
