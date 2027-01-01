// The part "Wild Shape limits" of the subclass form (ORC-658; docs/design/homebrew-forms.md, "Wild Shape limits" and "In
// the form"): the rows, the picker of the creatures, the yellow lines, the save, and the round trip of an .orcbrew file.
import "fake-indexeddb/auto";
import { itemAt } from "@orc-alchemy/engine/2014/stored";
import { answerConfirmDialog, optionNames, pickFromPicker } from "@orc-alchemy/ui/testing";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { engine2014, loadEngine2014, type StoredMap } from "../../engine/engine-2014.ts";
import { loadMonsters } from "../../engine/monsters.ts";
import { orcbrewHomebrew, useHomebrew } from "../../state/homebrew.ts";
import { packItemDraftId, saveFormDraft } from "../../storage/form-drafts.ts";
import { HomebrewBuilder } from "../HomebrewBuilder.tsx";
import { choose, groups, shown } from "./test-picks.ts";
import {
  AIR_ELEMENTAL,
  CALM_THE_HERD,
  DRIFT_FORM,
  DRIFT_LIMITS,
  MIST_FORM,
  STORM_FORMS,
  SUBCLASSES,
  WEATHER_PACK,
  WILD_SHAPE,
  weatherCircle,
  weatherOrcbrew,
} from "./test-wild-shape-pack.ts";

vi.mock("../../engine/monsters.ts", async (original) => {
  const module = await original<typeof import("../../engine/monsters.ts")>();
  return { ...module, loadMonsters: vi.fn(module.loadMonsters) };
});

beforeAll(() => loadEngine2014());
afterEach(async () => {
  cleanup();
  for (const { id } of useHomebrew.getState().packs) await useHomebrew.getState().remove(id);
  useHomebrew.setState({ lastImport: null, pending: null });
});

const LIMITS = "Wild Shape limits";
const EDIT = `/content/edit/subclass/${encodeURIComponent(WEATHER_PACK)}/circle-of-the-weathervane`;
const stored = () =>
  itemAt(useHomebrew.getState().packs.find((p) => p.id === WEATHER_PACK)?.plugin ?? {}, SUBCLASSES, "~:circle-of-the-weathervane") as StoredMap;

async function open(path = EDIT) {
  const router = createMemoryRouter(
    [
      { path: "/content", element: <h1>My Content</h1> },
      { path: "/content/new/:type", element: <HomebrewBuilder /> },
      { path: "/content/edit/:type/:pack/:key", element: <HomebrewBuilder /> },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
  await screen.findByRole("textbox", { name: "Name" });
  return router;
}
const load = (circle: StoredMap) => useHomebrew.getState().load(`${WEATHER_PACK}.orcbrew`, weatherOrcbrew(circle));
async function save(router: Awaited<ReturnType<typeof open>>) {
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(router.state.location.pathname).toBe("/content"), { timeout: 10_000 });
}
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const section = () => screen.getByRole("group", { name: LIMITS });
const limitRows = () =>
  within(section())
    .queryAllByRole("combobox", { name: /^Wild Shape limit row/ })
    .map((c) => c.textContent);
/** The add button of the picker, once the creatures are there. */
const addCreature = () =>
  waitFor(() => {
    const button = screen.getByRole("button", { name: "Add a creature" });
    expect(button).not.toHaveAttribute("aria-disabled", "true");
    return button;
  });
const useThis = (feature: string) => screen.queryByRole("button", { name: `${feature} ${LIMITS}: Use this` });

test("the part shows with no row for the class Druid, and not for the class Monk", async () => {
  await open("/content/new/subclass");
  expect(screen.queryByRole("group", { name: LIMITS })).toBeNull();
  await choose("Class", "Druid");
  expect(groups()).toEqual(["Level modifiers", "Resources", LIMITS, "Other modifiers", "Features"]);
  expect(limitRows()).toEqual([]);
  expect(section().textContent).toContain(
    "The highest challenge rating that a druid of this subclass can turn into. Leave it empty to keep the druid's own limit: CR 1/4, then 1/2 from level 4 and 1 from level 8.",
  );
  await choose("Class", "Monk");
  expect(screen.queryByRole("group", { name: LIMITS })).toBeNull();
});

test("a part that the user does not touch is not stored; rows are stored, and the last one can go", async () => {
  await load(weatherCircle([CALM_THE_HERD]));
  let router = await open();
  const before = stored();
  expect(before).not.toHaveProperty([WILD_SHAPE]);
  await save(router);
  expect(stored()).toEqual(before);
  cleanup();

  router = await open();
  click("Add a level");
  expect(limitRows()).toEqual(["2", "1"]);
  await choose("Wild Shape limit row 1 from level", "6");
  await choose("Wild Shape limit row 1 challenge rating", "2");
  await pickFromPicker(await addCreature(), "Air Elemental");
  expect([shown("Air Elemental from level"), shown("Air Elemental uses")]).toEqual(["2", "1"]);
  await choose("Air Elemental from level", "10");
  await choose("Air Elemental uses", "2");
  await save(router);
  expect(stored()).toEqual({ ...before, [WILD_SHAPE]: { "~:limits": [{ "~:from": 6, "~:value": 2 }], "~:other-forms": [AIR_ELEMENTAL] } });
  cleanup();

  // Each X removes its row at once, with Undo. The empty part stays stored.
  router = await open();
  click("Delete Wild Shape limit row 1");
  expect(limitRows()).toEqual([]);
  click("Undo");
  expect(limitRows()).toEqual(["6", "2"]);
  click("Delete Wild Shape limit row 1");
  click("Delete Air Elemental");
  expect(screen.getByText(/Removed Air Elemental\./)).toBeTruthy();
  await save(router);
  expect(stored()).toEqual({ ...before, [WILD_SHAPE]: { "~:limits": [], "~:other-forms": [] } });
});

test("the picker lists each creature of the content that has no row, of each type and of the packs", async () => {
  await load(weatherCircle([]));
  await open();
  const names = async () => {
    fireEvent.click(await addCreature());
    const dialog = await screen.findByRole("dialog", { name: "Add a creature" });
    return { dialog, rows: [...dialog.querySelectorAll(".ui-list-row")].map((row) => row.getAttribute("aria-label")) };
  };
  const { dialog, rows } = await names();
  expect(rows).toHaveLength(318);
  expect(rows).toEqual(expect.arrayContaining(["Air Elemental", "Mist Hound", "Wolf", "Adult Red Dragon"]));
  fireEvent.click(within(dialog).getByRole("button", { name: "Mist Hound" }));
  await waitFor(() => expect(dialog.querySelectorAll(".ui-list-row")).toHaveLength(317));
}, 20_000);

test("a creature that the content does not have shows its stored name with a note, only when the creatures are there, and the save keeps it", async () => {
  const part = { "~:limits": [], "~:other-forms": [{ "~:key": "~:fog-stag", "~:name": "Fog Stag", "~:from": 6, "~:uses": 1 }, AIR_ELEMENTAL] };
  await load(weatherCircle([], { [WILD_SHAPE]: part }));
  const before = stored();
  vi.mocked(loadMonsters).mockRejectedValueOnce(new Error("no connection"));
  const router = await open();
  // A load that fails keeps the rows and says so. Try again loads the creatures.
  expect((await screen.findByRole("alert")).textContent).toBe("The creatures could not load: no connection");
  expect(section().textContent).toContain("Fog Stag");
  expect(section().textContent).not.toContain("not in your content");
  click("Try again");
  await addCreature();
  expect(screen.queryByRole("alert")).toBeNull();
  expect(within(section()).getAllByText("not in your content")).toHaveLength(1);
  expect(within(section()).getByText("not in your content").parentElement?.textContent).toBe("Fog Stagnot in your content");
  await save(router);
  expect(before[WILD_SHAPE]).toEqual(part);
  expect(stored()).toEqual(before);
});

test("Use this adds the rows of its feature, the lines of the other features stay, and the save names the features", async () => {
  await load(weatherCircle([DRIFT_FORM, CALM_THE_HERD, STORM_FORMS, MIST_FORM]));
  const before = stored();
  const router = await open();
  await waitFor(() => expect(useThis("Storm Forms")).not.toBeNull());
  expect(section().textContent).toContain(
    "The text of “Drift Form” says “You can use Wild Shape to transform into a beast with a challenge rating as high as 1. At 6th level, it is your druid level divided by 3, rounded down.” Suggested: CR 1 from level 2, CR 2 from level 6, CR 3 from level 9, CR 4 from level 12, CR 5 from level 15, CR 6 from level 18.",
  );
  expect(section().textContent).toContain(
    "The text of “Storm Forms” says “You can expend two uses of Wild Shape to transform into an air elemental.” Suggested: Air Elemental from level 10, 2 uses.",
  );
  expect(section().textContent).toContain("Suggested: Mist Hound from level 14, 1 use.");
  expect(useThis("Calm the Herd")).toBeNull();

  click(`Storm Forms ${LIMITS}: Use this`);
  expect(useThis("Storm Forms")).toBeNull();
  expect([shown("Air Elemental from level"), shown("Air Elemental uses")]).toEqual(["10", "2"]);
  expect(useThis("Mist Form")).not.toBeNull();
  // A change of the class and back keeps the part, the used line and the other lines.
  await choose("Class", "Monk");
  await choose("Class", "Druid");
  await waitFor(() => expect(useThis("Drift Form")).not.toBeNull());
  expect(useThis("Storm Forms")).toBeNull();
  // The limit of a level that has a row is replaced.
  click("Add a level");
  await choose("Wild Shape limit row 1 challenge rating", "1/2");
  click(`Drift Form ${LIMITS}: Use this`);
  expect(limitRows()).toEqual(["2", "1", "6", "2", "9", "3", "12", "4", "15", "5", "18", "6"]);
  // A used line does not come back when the user removes its row.
  click("Delete Air Elemental");
  expect(useThis("Storm Forms")).toBeNull();
  click("Undo");
  await save(router);
  expect(stored()).toEqual({
    ...before,
    [WILD_SHAPE]: {
      "~:limits": DRIFT_LIMITS,
      "~:other-forms": [{ ...AIR_ELEMENTAL, "~:feature": "Storm Forms" }],
      "~:features": ["Drift Form"],
    },
  });
  cleanup();

  // The part is stored now, so no line shows, also not that of Mist Form.
  await open();
  await addCreature();
  expect(within(section()).queryByRole("button", { name: /Use this/ })).toBeNull();
}, 20_000);

test("two features with one name each keep their own line", async () => {
  const improvement = (level: number, rating: number) => ({
    "~:name": "Wild Shape Improvement",
    "~:level": level,
    "~:description": `You can transform into a beast with a challenge rating as high as ${rating}.`,
  });
  await load(weatherCircle([improvement(2, 1), improvement(6, 2)]));
  await open();
  const buttons = () => within(section()).queryAllByRole("button", { name: `Wild Shape Improvement ${LIMITS}: Use this` });
  await waitFor(() => expect(buttons()).toHaveLength(2));
  fireEvent.click(buttons()[0]);
  expect(buttons()).toHaveLength(1);
  // The other line stays also when the first feature goes and its index moves.
  click("Delete feature 1");
  await answerConfirmDialog("Delete feature");
  expect(buttons()).toHaveLength(1);
  fireEvent.click(buttons()[0]);
  expect(buttons()).toHaveLength(0);
  expect(limitRows()).toEqual(["2", "1", "6", "2"]);
});

test("Discard changes brings the lines back when the saved item has no part", async () => {
  await load(weatherCircle([DRIFT_FORM]));
  const base = { ...stored(), "~:option-pack": WEATHER_PACK };
  const id = packItemDraftId(WEATHER_PACK, SUBCLASSES.slice(2), "circle-of-the-weathervane");
  const record = { ...base, [WILD_SHAPE]: { "~:limits": [], "~:other-forms": [AIR_ELEMENTAL] } };
  await saveFormDraft({ id, record, base, updatedAt: new Date().toISOString() });
  await open();
  await addCreature();
  expect(useThis("Drift Form")).toBeNull();
  click("Discard changes");
  expect(useThis("Drift Form")).not.toBeNull();
});

test("the item keeps the part when the class changes", async () => {
  const part = { "~:limits": [{ "~:from": 6, "~:value": 2 }], "~:other-forms": [], "~:features": ["Drift Form"] };
  await load(weatherCircle([], { [WILD_SHAPE]: part }));
  const before = stored();
  const router = await open();
  await choose("Class", "Monk");
  await save(router);
  expect(before[WILD_SHAPE]).toEqual(part);
  expect(stored()).toEqual({ ...before, "~:class": "~:monk" });
});

test("an export and an import give the same rows", async () => {
  const part = {
    "~:limits": [
      { "~:from": 2, "~:value": 0.25 },
      { "~:from": 4, "~:value": 0.5 },
      { "~:from": 6, "~:value": 2 },
    ],
    "~:other-forms": [{ ...AIR_ELEMENTAL, "~:feature": "Storm Forms" }],
    "~:features": ["Drift Form"],
  };
  await load(weatherCircle([STORM_FORMS], { [WILD_SHAPE]: part }));
  const before = stored();
  expect(before[WILD_SHAPE]).toEqual(part);
  const exported = engine2014().exportOrcbrew(orcbrewHomebrew(), { pack: WEATHER_PACK });
  if (!("text" in exported) || typeof exported.text !== "string") throw new Error("no export");
  await useHomebrew.getState().remove(WEATHER_PACK);
  await useHomebrew.getState().load(`${WEATHER_PACK}.orcbrew`, exported.text);
  expect(stored()).toEqual(before);
  await open();
  expect(limitRows()).toEqual(["2", "1/4", "4", "1/2", "6", "2"]);
  expect(shown("Air Elemental from level")).toBe("10");
  expect(await optionNames(screen.getByRole("combobox", { name: "Wild Shape limit row 1 challenge rating" }))).toContain("30");
});
