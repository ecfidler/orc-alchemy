// The page Review abilities: Magic items (ORC-569, docs/design/homebrew-forms.md, "Review abilities: Magic items"): the
// line with the link on My Content, the rows, Save, a problem that stops Save, and the skipped rows. The line of the
// import result is in ImportPage.test.tsx.
import "fake-indexeddb/auto";
import { AMOUNT_NOTE } from "@orc-alchemy/ui";
import { answerConfirmDialog, confirmDialogOpen } from "@orc-alchemy/ui/testing";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { MI, magicItem } from "../compendium/test-magic-items.ts";
import { loadEngine2014, type StoredMap } from "../engine/engine-2014.ts";
import { useHomebrew } from "../state/homebrew.ts";
import { reloadSkipped, replaceSkippedItems, SKIPPED_ITEMS_KEY, SKIPPED_USES_KEY, useSkippedItems } from "../state/skipped-uses.ts";
import { clearFormDrafts } from "../storage/form-drafts.ts";
import { listMagicItems, type MagicItemRecord } from "../storage/packs.ts";
import { abilityItems, abilityRows, REVIEW_ABILITIES_PATH, startAbility } from "./builders/review-abilities.ts";
import { form, resetHomebrew, type } from "./builders/test-magic-item.tsx";
import { HomebrewBuilder } from "./HomebrewBuilder.tsx";
import { MyContent } from "./MyContent.tsx";
import { ReviewAbilities } from "./ReviewAbilities.tsx";

const USES = "~:orc-alchemy.items/uses";
const WAND =
  "This wand is warm. It has 7 charges. Spend them to cast burning hands (1 charge) or fireball (3 charges). The wand regains 1d6 + 1 expended charges daily at dawn.";
const HORN = "Once used, it can't be used again until the next dawn.";
const PEARL = "Once used, it can't be used again until you finish a long rest.";
const BRACER = "It is copper. It has a number of charges.";
const INTRO = "The text of these magic items may give abilities. Check the abilities in each row, then save. Nothing changes until you save.";
const HINT = "The text may describe abilities, but gives no clear amount. Set them by hand.";
const LEAVE = "The abilities on this page have changes that are not saved. Leave anyway?";
const LINE = (n: number) => `${n} magic items may have active abilities to track during play. Review them`;

const item = (name: string, description: string, more: StoredMap = {}) =>
  magicItem(name, "wondrous-item", { [`${MI}rarity`]: "~:rare", [`${MI}description`]: description, ...more });
const HINT_ITEM = item("Bracer of Static", BRACER);
const SUGGESTED = [item("Horn of Dawn", HORN), item("Pearl of Rest", PEARL), item("Wand of Embers", WAND)];
const load = (...items: StoredMap[]) => useHomebrew.getState().loadMagicItems(items);

beforeAll(() => loadEngine2014());
beforeEach(() => {
  localStorage.clear();
  reloadSkipped();
});
afterEach(async () => {
  await resetHomebrew();
  await clearFormDrafts();
  cleanup();
  vi.restoreAllMocks();
});

function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      { path: "/content", element: <MyContent /> },
      { path: REVIEW_ABILITIES_PATH, element: <ReviewAbilities /> },
      { path: "/content/edit/:type/:key", element: <HomebrewBuilder /> },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
  return router;
}
async function openPage() {
  const router = renderAt(REVIEW_ABILITIES_PATH);
  await screen.findByRole("checkbox", { name: "All rows" });
  return router;
}
const box = (name: string) => screen.getByRole("checkbox", { name });
const isOn = (name: string) => box(name).getAttribute("aria-checked");
const field = (name: string) => screen.getByRole<HTMLInputElement>("textbox", { name });
const clickSave = (rows: string) => fireEvent.click(screen.getByRole("button", { name: `Save ${rows}` }));
/** The stored records with more keys in the item of one of them. */
const withStored = (records: unknown[], id: string, more: StoredMap) =>
  (records as MagicItemRecord[]).map((record) =>
    record.id === id ? { ...record, item: { ...record.item, ...more }, updatedAt: expect.any(String) as unknown } : record,
  );
const line = () => screen.queryByText(/may have active abilities/)?.textContent;
const magicItems = async () => within(await screen.findByRole("region", { name: "Magic items" }));

test("My Content counts the items with a suggestion, and Review them opens the page; a hint is not counted", async () => {
  await load(HINT_ITEM, ...SUGGESTED);
  renderAt("/content");
  const section = await magicItems();
  expect(line()).toBe(LINE(3));
  fireEvent.click(section.getByRole("link", { name: "Review them" }));
  expect((await screen.findByRole("heading", { level: 1 })).textContent).toBe("Review abilities: Magic items");
  expect(screen.getByText(INTRO)).toBeTruthy();
});

test("the line has a singular form, and does not show for a hint, stored uses, Consumable or a skipped item", async () => {
  const consumable = item("Pearl of Rest", PEARL, { "~:orc-alchemy.items/consumed": true });
  await load(HINT_ITEM, consumable, item("Horn of Dawn", HORN));
  renderAt("/content");
  await magicItems();
  expect(line()).toBe("1 magic item may have active abilities to track during play. Review it");
  replaceSkippedItems(["horn-of-dawn"]);
  await waitFor(() => expect(line()).toBeUndefined());
  replaceSkippedItems([]);
  await waitFor(() => expect(line()).toBeTruthy());
  await load(item("Horn of Dawn", HORN, { "~:orc-alchemy.items/uses": { "~:unit": "use", "~:amount": 1, "~:recharge": "dawn", "~:recover": "all" } }));
  await waitFor(() => expect(line()).toBeUndefined());
});

test("a row has the marked text and the fields of the suggestion, each control with the name of its item", async () => {
  await load(HINT_ITEM, ...SUGGESTED);
  await useHomebrew.getState().setMagicItemEnabled("horn-of-dawn", false);
  await openPage();
  // An item that is off has its row too, and the rows have the order of My Content.
  expect(["Bracer of Static", "Horn of Dawn", "Pearl of Rest", "Wand of Embers"].map(isOn)).toEqual(["false", "true", "true", "true"]);
  expect(isOn("All rows")).toBe("mixed");
  expect(screen.getByText("3 of 4 checked")).toBeTruthy();
  expect([...document.querySelectorAll("mark")].map((mark) => mark.textContent)).toContain("has 7 charges");
  expect(field("Uses, Wand of Embers").value).toBe("7");
  expect(field("Unit name, Wand of Embers").value).toBe("charge");
  expect(field("Roll, Wand of Embers").value).toBe("1d6 + 1");
  expect(field("Name, option 2, Wand of Embers").value).toBe("Fireball");
  expect(field("Cost, option 2, Wand of Embers").value).toBe("3");
  expect(field("Uses, Horn of Dawn").value).toBe("1");
  // Each row is a region with the name of its item.
  expect(within(screen.getByRole("region", { name: "Wand of Embers" })).getAllByRole("textbox")).toHaveLength(7);
});

test("the quotes of a row have no marks of the text, and mark the phrases", async () => {
  await load(item("Wand of Marks", "**Old.** The wand has **7 charges**. It regains 1d6 + 1 _expended_ charges daily at dawn."));
  await openPage();
  expect([...document.querySelectorAll("blockquote")].map((quote) => quote.textContent)).toEqual([
    "“The wand has 7 charges.”",
    "“It regains 1d6 + 1 expended charges daily at dawn.”",
  ]);
  expect([...document.querySelectorAll("mark")].map((mark) => mark.textContent)).toEqual(["has 7 charges", "regains 1d6 + 1 expended charges daily at dawn"]);
});

/** The name of a control: its aria-label, the elements that name it, its label element, or its text. */
const nameOf = (control: Element) =>
  control.getAttribute("aria-label") ??
  control
    .getAttribute("aria-labelledby")
    ?.split(" ")
    .map((id) => document.getElementById(id)?.textContent)
    .join(" ") ??
  (control as HTMLInputElement).labels?.[0]?.textContent ??
  control.textContent;
/** The names of all buttons and fields. A segment of a toggle is named in its group: "Recharges, Wand of Embers: Dawn". */
const controlNames = () =>
  ["button", "textbox", "checkbox"].flatMap((role) =>
    screen.getAllByRole(role).map((control) => {
      const name = nameOf(control);
      const toggle = control.closest(".ui-segmented");
      return toggle ? `${nameOf(toggle)}: ${name}` : name;
    }),
  );

test("each button and field has a name of its own, which starts with its label, also with a removed option in two rows", async () => {
  await load(HINT_ITEM, item("Rod of Embers", WAND), item("Wand of Embers", WAND));
  await openPage();
  for (const name of ["Rod of Embers", "Wand of Embers"]) fireEvent.click(screen.getByRole("button", { name: `Remove option 1, ${name}` }));
  const names = controlNames();
  expect(names.filter((name, i) => names.indexOf(name) !== i)).toEqual([]);
  expect(names).toEqual(
    expect.arrayContaining([
      "Uses, Wand of Embers",
      "Recharges, Wand of Embers: Dawn",
      "Regains, Wand of Embers: A roll",
      "Consumable, Wand of Embers",
      "Name, option 1, Wand of Embers",
      "Option 1, Wand of Embers: Own uses",
      "Undo, Wand of Embers",
      "Dismiss, Wand of Embers",
      "Add option, Wand of Embers",
    ]),
  );
  fireEvent.click(screen.getByRole("button", { name: "Undo, Wand of Embers" }));
  expect(field("Name, option 2, Wand of Embers").value).toBe("Fireball");
  expect(screen.queryByRole("textbox", { name: "Name, option 2, Rod of Embers" })).toBeNull();
});

test("Save writes the checked row only, and skips the others with a suggestion; nothing is written before Save", async () => {
  await load(HINT_ITEM, ...SUGGESTED);
  const before = await listMagicItems();
  await openPage();
  fireEvent.click(box("Horn of Dawn"));
  fireEvent.click(box("Pearl of Rest"));
  fireEvent.change(field("Uses, Wand of Embers"), { target: { value: "5" } });
  expect(await listMagicItems()).toEqual(before);
  expect(localStorage.getItem(SKIPPED_ITEMS_KEY)).toBeNull();

  clickSave("1 row");
  expect(await screen.findByText("Saved 1 row. Skipped 2.")).toBeTruthy();
  const uses = {
    "~:unit": "charge",
    "~:amount": 5,
    "~:recharge": "dawn",
    "~:recover": "1d6 + 1",
    "~:options": [
      { "~:name": "Burning Hands", "~:cost": 1 },
      { "~:name": "Fireball", "~:cost": 3 },
    ],
  };
  expect(await listMagicItems()).toEqual(withStored(before, "wand-of-embers", { [USES]: uses }));
  // The saved row and the skipped rows are gone, and the hint row stays.
  expect(screen.queryByRole("checkbox", { name: "Wand of Embers" })).toBeNull();
  expect(screen.queryByRole("checkbox", { name: "Horn of Dawn" })).toBeNull();
  expect(isOn("Bracer of Static")).toBe("false");
  expect(JSON.parse(localStorage.getItem(SKIPPED_ITEMS_KEY)!)).toEqual(["horn-of-dawn", "pearl-of-rest"]);
  expect(localStorage.getItem(SKIPPED_USES_KEY)).toBeNull();
});

test("a hint row starts empty and unchecked; its fields check it, and a row with nothing set stores nothing", async () => {
  await load(HINT_ITEM);
  const before = await listMagicItems();
  await openPage();
  expect(screen.getByText("No suggestion")).toBeTruthy();
  expect(screen.getByText(HINT)).toBeTruthy();
  expect(field("Uses, Bracer of Static").value).toBe("");
  // Checked by hand with nothing set: Save writes no row, and a hint row is not skipped.
  fireEvent.click(box("Bracer of Static"));
  clickSave("0 rows");
  expect(await screen.findByText("Saved 0 rows. Skipped 0.")).toBeTruthy();
  expect(isOn("Bracer of Static")).toBe("false");

  fireEvent.change(field("Uses, Bracer of Static"), { target: { value: "3" } });
  expect(isOn("Bracer of Static")).toBe("true");
  fireEvent.change(field("Uses, Bracer of Static"), { target: { value: "" } });
  expect(isOn("Bracer of Static")).toBe("false");
  fireEvent.click(box("Consumable, Bracer of Static"));
  expect(isOn("Bracer of Static")).toBe("true");
  clickSave("1 row");
  // No row is left, so the page has the frame of a page with nothing to save.
  expect(await screen.findByText("No magic item has abilities to be reviewed.")).toBeTruthy();
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Review abilities: Magic items");
  expect(await listMagicItems()).toEqual(withStored(before, "bracer-of-static", { "~:orc-alchemy.items/consumed": true }));
});

test("Show skipped shows a skipped row again, unchecked and marked, and a Save of it takes the skip away", async () => {
  await load(...SUGGESTED);
  replaceSkippedItems(["horn-of-dawn", "pearl-of-rest", "wand-of-embers"]);
  const before = await listMagicItems();
  await openPage();
  expect(screen.getByText("Every row is skipped. Turn on Show skipped to see them.")).toBeTruthy();
  fireEvent.click(box("Show skipped"));
  expect(screen.getAllByText("Skipped")).toHaveLength(3);
  expect(isOn("Horn of Dawn")).toBe("false");
  expect(field("Uses, Horn of Dawn").value).toBe("1");
  fireEvent.click(box("Horn of Dawn"));
  clickSave("1 row");
  expect(await screen.findByText("Saved 1 row. Skipped 2.")).toBeTruthy();
  const uses = { "~:unit": "use", "~:amount": 1, "~:recharge": "dawn", "~:recover": "all" };
  expect(await listMagicItems()).toEqual(withStored(before, "horn-of-dawn", { [USES]: uses }));
  expect(useSkippedItems.getState()).toEqual(["pearl-of-rest", "wand-of-embers"]);
});

test("a problem in a checked row stops Save: it shows at its field, which gets the focus, and nothing is written", async () => {
  await load(...SUGGESTED);
  const before = await listMagicItems();
  await openPage();
  fireEvent.change(field("Uses, Pearl of Rest"), { target: { value: "many" } });
  expect(screen.queryByText(AMOUNT_NOTE)).toBeNull();
  clickSave("3 rows");
  const problems = await screen.findByRole("list", { name: "Problems: Uses, Pearl of Rest" });
  expect(problems.textContent).toBe(AMOUNT_NOTE);
  await waitFor(() => expect(document.activeElement).toBe(field("Uses, Pearl of Rest")));
  expect(await listMagicItems()).toEqual(before);
  expect(useSkippedItems.getState()).toEqual([]);

  // An unchecked row does not stop Save.
  fireEvent.click(box("Pearl of Rest"));
  expect(screen.queryByText(AMOUNT_NOTE)).toBeNull();
  clickSave("2 rows");
  expect(await screen.findByText("Saved 2 rows. Skipped 1.")).toBeTruthy();
});

test("a changed row asks before the user leaves; a row set back as it started does not", async () => {
  await load(...SUGGESTED);
  const router = await openPage();
  fireEvent.click(box("Horn of Dawn"));
  router.navigate("/content");
  expect(await answerConfirmDialog("Stay")).toBe(LEAVE);
  expect(isOn("Horn of Dawn")).toBe("false");
  fireEvent.click(box("Horn of Dawn"));
  router.navigate("/content");
  await magicItems();
  expect(await confirmDialogOpen()).toBe(false);
});

test("a write that fails shows why in the bar and skips nothing", async () => {
  await load(...SUGGESTED);
  await openPage();
  const { loadMagicItems } = useHomebrew.getState();
  useHomebrew.setState({ loadMagicItems: () => Promise.reject(new Error("The disk is full")) });
  fireEvent.click(box("Horn of Dawn"));
  clickSave("2 rows");
  expect((await screen.findByRole("alert")).textContent).toBe("The disk is full");
  expect(useSkippedItems.getState()).toEqual([]);
  useHomebrew.setState({ loadMagicItems });
});

test("an item that was deleted since the rows were read is an error", async () => {
  await load(...SUGGESTED);
  const { magicItems: records } = useHomebrew.getState();
  const entries = abilityRows(records).map((row) => ({ row, draft: startAbility(row, false) }));
  expect(abilityItems(records, entries)).toHaveLength(3);
  expect(() => abilityItems(records.slice(1), entries)).toThrow("Horn of Dawn is no longer in My Content. Nothing was saved. Reload the page.");
});

test("the delete of an item forgets its skipped row", async () => {
  await load(...SUGGESTED);
  replaceSkippedItems(["horn-of-dawn", "wand-of-embers"]);
  renderAt("/content");
  fireEvent.click((await magicItems()).getByRole("button", { name: "Delete Horn of Dawn" }));
  await answerConfirmDialog("Delete");
  await waitFor(() => expect(useSkippedItems.getState()).toEqual(["wand-of-embers"]));
  expect(JSON.parse(localStorage.getItem(SKIPPED_ITEMS_KEY)!)).toEqual(["wand-of-embers"]);
});

test("a rename in the form forgets the skipped row", async () => {
  await load(...SUGGESTED);
  replaceSkippedItems(["horn-of-dawn"]);
  renderAt("/content/edit/magicItem/horn-of-dawn");
  await form("Edit magic item");
  type("Name", "Horn of Dusk");
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await magicItems();
  await waitFor(() => expect(line()).toBe(LINE(3)));
  expect(useSkippedItems.getState()).toEqual([]);
});
