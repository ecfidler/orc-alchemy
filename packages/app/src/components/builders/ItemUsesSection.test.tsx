// Tests of the section "Interactivity" of the magic item form (ORC-568, docs/design/homebrew-forms.md "The Uses section
// of the magic item form"): the fields, Save, the suggestion lines, the preview, and the title of the form.
import "fake-indexeddb/auto";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { MI, magicItem } from "../../compendium/test-magic-items.ts";
import { engine, loadEngine } from "../../engine/engine.ts";
import { readBundleMagicItems } from "../../engine/import.ts";
import { useHomebrew } from "../../state/homebrew.ts";
import { clearFormDrafts, magicItemDraftId, readFormDraft } from "../../storage/form-drafts.ts";
import { ExportEverything } from "../Export.tsx";
import { form, renderAt, resetHomebrew, save, stored, type } from "./test-magic-item.tsx";
import { choose } from "./test-picks.ts";

const USES = "~:orc-alchemy.items/uses";
const CONSUMED = "~:orc-alchemy.items/consumed";
const DRAFT = "~:orc-alchemy.form/uses";
const TEXT =
  "The wand has 7 charges. Spend them to cast burning hands (1 charge) or fireball (3 charges). The wand regains 1d6 + 1 expended charges daily at dawn.";
const HELP = "A character with this item gains this ability on the sheet. It can be modified by hand in their inventory.";
const NAME_ONLY = "An item with no uses shows its name only.";
const HAS_PROBLEM = "The preview shows the uses when the fields have no problem.";
const STORED = {
  "~:unit": "charge",
  "~:amount": 7,
  "~:recharge": "dawn",
  "~:recover": "1d6 + 1",
  "~:options": [
    { "~:name": "Burning Hands", "~:cost": 1 },
    { "~:name": "Fireball", "~:cost": 3 },
  ],
};

beforeAll(() => loadEngine());
afterEach(async () => {
  await resetHomebrew();
  await clearFormDrafts();
  vi.restoreAllMocks();
});

/** Opens the form of a stored Wand of Embers with more fields. */
async function openWand(more: Record<string, unknown> = {}, itemType = "wand") {
  await useHomebrew.getState().loadMagicItems([magicItem("Wand of Embers", itemType, { [`${MI}rarity`]: "~:rare", ...more })]);
  const router = renderAt("/content/edit/magicItem/wand-of-embers");
  await form("Edit magic item");
  return router;
}
const section = () => within(screen.getByRole("group", { name: "Interactivity" }));
const preview = () => within(section().getByRole("group", { name: "Preview" }));
const field = (name: string) => section().queryByRole<HTMLInputElement>("textbox", { name });
const click = (name: string | RegExp) => fireEvent.click(section().getByRole("button", { name }));
const lines = () => [...document.querySelectorAll(".ui-note-line")].map((line) => line.textContent);
const saved = async () => {
  fireEvent.click(save());
  await screen.findByRole("heading", { name: "My Content" });
  return stored("wand-of-embers")!.item as Record<string, unknown>;
};

test("the section is the last one of a new item, with its help line, and the preview of an item with no uses", async () => {
  renderAt("/content/new/magicItem");
  await form("New magic item");
  expect([...document.querySelectorAll("form .ui-fieldset")].at(-1)).toBe(screen.getByRole("group", { name: "Interactivity" }));
  expect(section().getByText(HELP)).toBeTruthy();
  expect(field("Uses")!.value).toBe("");
  for (const hidden of ["Unit name", "Roll"]) expect(field(hidden)).toBeNull();
  expect(section().getByRole("checkbox", { name: "Consumable" })).toBeTruthy();
  expect(section().getByRole("button", { name: "Add option" })).toBeTruthy();
  expect(preview().getByText(NAME_ONLY)).toBeTruthy();
  expect(lines()).toEqual([]);
});

test("the title and the toast name the magic item", async () => {
  await openWand();
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Edit magic item: Wand of Embers");
  await saved();
  expect(await screen.findByText("Saved Wand of Embers.")).toBeTruthy();
});

test("given the text This wand has 7 charges, the yellow line suggests 7 charges and Use this fills the fields", async () => {
  await openWand({ [`${MI}description`]: "This wand has 7 charges" });
  expect(lines()).toEqual(["The text says “This wand has 7 charges”. Suggested: 7 charges. Use this"]);
  click(/^Use this/);
  expect(field("Uses")!.value).toBe("7");
  expect(field("Unit name")!.value).toBe("charge");
  expect(lines()).toEqual([]);
});

test("Use this fills the options too; Save writes the uses, and the form loads them again", async () => {
  await openWand({ [`${MI}description`]: TEXT });
  expect(lines()).toEqual([`The text says “${TEXT}” Suggested: 7 charges, dawn, regains 1d6 + 1, 2 options. Use this`]);
  click(/^Use this/);
  expect(field("Name, option 2")!.value).toBe("Fireball");
  const before = stored("wand-of-embers")!.item;
  expect(await saved()).toEqual({ ...before, [USES]: STORED });
  cleanup();
  renderAt("/content/edit/magicItem/wand-of-embers");
  await form("Edit magic item");
  expect(field("Uses")!.value).toBe("7");
  expect(field("Roll")!.value).toBe("1d6 + 1");
  expect(field("Name, option 1")!.value).toBe("Burning Hands");
});

test("a text with no clear amount gives a hint with no button", async () => {
  await openWand({ [`${MI}description`]: "The wand has a number of charges." });
  expect(lines()).toEqual([
    "The text says “The wand has a number of charges.” The text may describe interactivity, but gives no clear amount. Set it by hand.",
  ]);
  expect(section().queryByRole("button", { name: /^Use this/ })).toBeNull();
});

test("given a potion with no uses, the line suggests Consumable, below the suggestion of its text; Use this checks it", async () => {
  await openWand({ [`${MI}description`]: "This flask has 3 charges." }, "potion");
  expect(lines()).toEqual([
    "The text says “This flask has 3 charges.” Suggested: 3 charges. Use this",
    "Potions and scrolls are consumable. Suggested: Consumable. Use this",
  ]);
  click("Use this: Consumable");
  expect(section().getByRole("checkbox", { name: "Consumable" }).getAttribute("aria-checked")).toBe("true");
  expect(lines()).toEqual(["The text says “This flask has 3 charges.” Suggested: 3 charges. Use this"]);
  const before = stored("wand-of-embers")!.item;
  expect(await saved()).toEqual({ ...before, [CONSUMED]: true });
});

test("the Consumable line follows the Type field", async () => {
  await openWand();
  expect(lines()).toEqual([]);
  await choose("Type", "Scroll");
  expect(lines()).toEqual(["Potions and scrolls are consumable. Suggested: Consumable. Use this"]);
});

test("the X of the option Fireball removes the row, the note says so, and Undo puts it back", async () => {
  await openWand({ [USES]: STORED });
  click("Remove option 2");
  expect(field("Name, option 2")).toBeNull();
  const note = document.querySelector(".ui-alert-note-message")!;
  expect(note.textContent).toBe("Removed the option Fireball. Undo");
  click("Undo");
  expect(field("Name, option 2")!.value).toBe("Fireball");
  click("Add option");
  click("Remove option 3");
  expect(document.querySelector(".ui-alert-note-message")!.textContent).toBe("Removed option 3. Undo");
});

test("an empty Uses field hides the fields of the count and keeps their values until Save, which removes the key", async () => {
  await openWand({ [USES]: { "~:unit": "charge", "~:amount": 7, "~:recharge": "7 days", "~:recover": 2 }, "~:my.app/color": "red" });
  type("Uses", "");
  for (const hidden of ["Unit name", "When the uses come back", "Number"]) expect(field(hidden)).toBeNull();
  type("Uses", "5");
  expect(field("Unit name")!.value).toBe("charge");
  expect(field("When the uses come back")!.value).toBe("7 days");
  expect(field("Number")!.value).toBe("2");
  type("Uses", "");
  const { [USES]: _, ...before } = stored("wand-of-embers")!.item as Record<string, unknown>;
  expect(before["~:my.app/color"]).toBe("red");
  expect(await saved()).toEqual(before);
});

test("Recharges and Regains stay with an empty Uses field while an option has its own uses, which follow them after a save", async () => {
  const blink = { "~:options": [{ "~:name": "Blink", "~:uses": { "~:amount": 1, "~:recharge": "dawn", "~:recover": "all" }, "~:note": "A jump" }] };
  await openWand({ [USES]: blink });
  expect(field("Uses")!.value).toBe("");
  expect(field("Unit name")).toBeNull();
  const toggle = (name: string) => section().getByRole("button", { name });
  // The name of each toggle starts with its visible label.
  for (const name of ["Recharges, Interactivity", "Regains, Interactivity"]) expect(section().getByRole("group", { name })).toBeTruthy();
  expect(toggle("Dawn").getAttribute("aria-pressed")).toBe("true");
  expect(toggle("All").getAttribute("aria-pressed")).toBe("true");
  click("Long rest");
  const before = stored("wand-of-embers")!.item;
  expect(await saved()).toEqual({
    ...before,
    [USES]: {
      "~:recharge": "long-rest",
      "~:recover": "all",
      "~:options": [{ "~:name": "Blink", "~:uses": { "~:amount": 1, "~:recharge": "long-rest", "~:recover": "all" }, "~:note": "A jump" }],
    },
  });
});

test("a value that is not valid stops Save, shows its problem at the field, and stays after a reload", async () => {
  await openWand({ [USES]: STORED });
  const before = stored("wand-of-embers");
  type("Uses", "abc");
  click("Other");
  expect(preview().getByText(HAS_PROBLEM)).toBeTruthy();
  fireEvent.click(save());
  const problems = await screen.findByRole("group", { name: "Problems of the form" });
  expect(problems.textContent).toContain("2 problems:");
  expect(section().getByRole("list", { name: "Problems: Uses" }).textContent).toBe("Type a number of 0 or more.");
  expect(section().getByRole("list", { name: "Problems: When the uses come back" }).textContent).toBe("Type when the uses come back.");
  expect(stored("wand-of-embers")).toEqual(before);

  const id = magicItemDraftId("wand-of-embers");
  await waitFor(async () => expect((await readFormDraft(id))?.record[DRAFT]).toMatchObject({ amount: "abc", recharge: "other" }), { timeout: 3000 });
  cleanup();
  renderAt("/content/edit/magicItem/wand-of-embers");
  await form("Edit magic item");
  expect(field("Uses")!.value).toBe("abc");
  expect(section().queryByRole("list")?.textContent ?? "").not.toContain("Type a number");
});

test("a change that the user reverses is no change: the form keeps no draft, and an unchanged Save keeps the stored keys as they are", async () => {
  const odd = { ...STORED, "~:note": "kept" };
  await openWand({ [USES]: odd, [CONSUMED]: false });
  const before = stored("wand-of-embers")!.item;
  type("Uses", "8");
  const id = magicItemDraftId("wand-of-embers");
  await waitFor(async () => expect(await readFormDraft(id)).toBeDefined(), { timeout: 3000 });
  type("Uses", "7");
  await waitFor(async () => expect(await readFormDraft(id)).toBeUndefined());
  expect(before).toMatchObject({ [USES]: odd, [CONSUMED]: false });
  expect(await saved()).toEqual(before);
});

test("the preview draws the line of the box and the entry of the tab; the counts change, start again, and are not saved", async () => {
  await openWand({ [USES]: STORED });
  const before = stored("wand-of-embers")!.item;
  const box = () => within(preview().getByRole("group", { name: "In the Equipment box" }));
  const tab = () => within(preview().getByRole("group", { name: "In the Items tab" }));
  const left = (n: number) => box().getByText((_, el) => el?.tagName === "BUTTON" && (el.getAttribute("aria-label") ?? "").includes(`${n} of 7 charges left`));
  expect(box().getByText("Wand of Embers")).toBeTruthy();
  fireEvent.click(tab().getByRole("button", { name: /3 charges/ }));
  expect(left(4)).toBeTruthy();
  fireEvent.click(preview().getByRole("button", { name: "Start again" }));
  expect(left(7)).toBeTruthy();
  fireEvent.click(tab().getByRole("button", { name: /3 charges/ }));
  type("Unit name", "spark");
  expect(tab().getByRole("button", { name: /3 sparks/ })).toBeTruthy();
  expect(preview().queryByText(/4 \/ 7/)).toBeNull();
  type("Unit name", "charge");
  expect(await saved()).toEqual(before);
});

test("a changed name of an option keeps the other keys of its stored option and the range of its cost", async () => {
  const options = [
    { "~:name": "Rats", "~:cost": { "~:min": 1, "~:max": 3 }, "~:note": "A swarm" },
    { "~:name": "Bolt", "~:cost": 2, "~:note": "Loud" },
  ];
  await openWand({ [USES]: { ...STORED, "~:options": options } });
  const before = stored("wand-of-embers")!.item as Record<string, unknown>;
  const names = section().getAllByRole<HTMLInputElement>("textbox", { name: /^Name, option \d$/ });
  // The second option takes the old name of the first.
  fireEvent.change(names[0], { target: { value: "Bats" } });
  fireEvent.change(names[1], { target: { value: "Rats" } });
  expect(await saved()).toEqual({
    ...before,
    [USES]: {
      ...STORED,
      "~:options": [
        { ...options[0], "~:name": "Bats" },
        { ...options[1], "~:name": "Rats" },
      ],
    },
  });
});

test("the preview of a consumable item has the Use button, which takes 1 from the quantity", async () => {
  await openWand({ [CONSUMED]: true });
  const uses = () => preview().getAllByRole("button", { name: "Use Wand of Embers" });
  expect(uses()).toHaveLength(2);
  fireEvent.click(uses()[0]);
  expect(uses()[0].getAttribute("aria-disabled")).toBe("true");
  fireEvent.click(preview().getByRole("button", { name: "Start again" }));
  expect(uses()[0].getAttribute("aria-disabled")).not.toBe("true");
});

test("the validator keeps the two keys, and Export everything writes them", async () => {
  const item = magicItem("Wand of Embers", "wand", { [`${MI}rarity`]: "~:rare", [USES]: STORED, [CONSUMED]: true });
  const checked = engine().validate.magicItem(item);
  expect(checked.problems).toEqual([]);
  expect(checked.item).toMatchObject({ [USES]: STORED, [CONSUMED]: true });
  await useHomebrew.getState().loadMagicItems([item]);
  let file: Blob | undefined;
  const createObjectURL = (blob: Blob) => {
    file = blob;
    return "blob:test";
  };
  vi.stubGlobal("URL", { ...URL, createObjectURL, revokeObjectURL: () => {} });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  render(<ExportEverything />);
  fireEvent.click(screen.getByRole("button", { name: "Export all characters and homebrew" }));
  await waitFor(() => expect(file).toBeDefined());
  vi.unstubAllGlobals();
  expect(readBundleMagicItems(await file!.text())?.items[0]).toMatchObject({ [USES]: STORED, [CONSUMED]: true });
});
