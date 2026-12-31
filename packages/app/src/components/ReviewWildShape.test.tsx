// The rows of the Wild Shape limits on the Review interactivity page, in the offer of the import log and in the count of My
// Content (ORC-658; docs/design/homebrew-forms.md, "Review uses page" and "After an import").
import "fake-indexeddb/auto";
import { itemAt } from "@orc-alchemy/engine/2014/stored";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { loadEngine2014, type StoredMap } from "../engine/engine-2014.ts";
import { loadMonsters, NO_CREATURES } from "../engine/monsters.ts";
import { useHomebrew } from "../state/homebrew.ts";
import { reloadSkipped, skippedOf, useSkippedUses } from "../state/skipped-uses.ts";
import { parseRowId, rowId } from "./builders/review-resource-rows.ts";
import { pageRows } from "./builders/review-uses.ts";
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
  WIND_RESERVE,
  weatherCircle,
  weatherOrcbrew,
} from "./builders/test-wild-shape-pack.ts";
import { ImportLog } from "./ImportLog.tsx";
import { MyContent } from "./MyContent.tsx";
import { ReviewUses } from "./ReviewUses.tsx";

vi.mock("../engine/monsters.ts", async (original) => {
  const module = await original<typeof import("../engine/monsters.ts")>();
  return { ...module, loadMonsters: vi.fn(module.loadMonsters) };
});

beforeAll(() => loadEngine2014());
beforeEach(() => {
  localStorage.clear();
  reloadSkipped();
  vi.mocked(loadMonsters).mockClear();
});
afterEach(async () => {
  cleanup();
  for (const { id } of useHomebrew.getState().packs) await useHomebrew.getState().remove(id);
  useHomebrew.setState({ lastImport: null, pending: null });
  localStorage.clear();
  reloadSkipped();
});

const REVIEW = `/content/review-interactivity/${encodeURIComponent(WEATHER_PACK)}`;
const ALL = [WIND_RESERVE, DRIFT_FORM, CALM_THE_HERD, STORM_FORMS, MIST_FORM];
const MIST_HOUND = { "~:key": "~:mist-hound", "~:name": "Mist Hound", "~:from": 14, "~:uses": 1 };
const load = (traits: StoredMap[], more?: StoredMap) => useHomebrew.getState().load(`${WEATHER_PACK}.orcbrew`, weatherOrcbrew(weatherCircle(traits, more)));
const stored = () => itemAt(useHomebrew.getState().packs[0].plugin, SUBCLASSES, "~:circle-of-the-weathervane") as StoredMap;

function ImportLogPage() {
  const lastImport = useHomebrew((state) => state.lastImport);
  return lastImport && <ImportLog result={lastImport} />;
}
function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      { path: "/content", element: <MyContent /> },
      { path: "/import", element: <ImportLogPage /> },
      { path: "/content/review-interactivity/:pack", element: <ReviewUses /> },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
}
/** The boxes of the rows of one feature: the row of its cost, then that of its Wild Shape limits. */
const boxes = (feature: string) => screen.getAllByRole("checkbox", { name: `Circle of the Weathervane ${feature}` });
const traitNames = () => (stored()["~:traits"] as StoredMap[]).map((t) => t["~:name"]);

test("a row shows the words of the yellow line, and Save adds the rows of the checked features with the names that the form writes", async () => {
  await load(ALL);
  // The creature of the pack counts too when the pack is off.
  await useHomebrew.getState().setPackEnabled(WEATHER_PACK, false);
  renderAt(REVIEW);
  const [drift] = await screen.findAllByRole("checkbox", { name: "Circle of the Weathervane Drift Form" }, { timeout: 10_000 });
  const card = drift.closest<HTMLElement>("[data-feature]")!;
  expect(card.textContent).toContain("Wild Shape limits");
  expect(card.textContent).toContain("CR 1 from level 2, CR 2 from level 6, CR 3 from level 9, CR 4 from level 12, CR 5 from level 15, CR 6 from level 18.");
  expect(within(card).queryByRole("combobox")).toBeNull();
  expect(screen.getByText("Air Elemental from level 10, 2 uses.")).toBeTruthy();
  expect(screen.getByText("Mist Hound from level 14, 1 use.")).toBeTruthy();
  expect(boxes("Calm the Herd")).toHaveLength(1);
  expect(boxes("Storm Forms")).toHaveLength(2);

  // The resource takes Wind Reserve out of the features, so each later feature moves up.
  fireEvent.click(boxes("Mist Form")[0]);
  fireEvent.click(screen.getByRole("button", { name: /^Save \d+ rows$/ }));
  await screen.findByText(/^Saved \d+ rows\. Skipped 1\./, {}, { timeout: 10_000 });
  expect(traitNames()).toEqual(["Drift Form", "Calm the Herd", "Storm Forms", "Mist Form"]);
  expect(stored()[WILD_SHAPE]).toEqual({
    "~:limits": DRIFT_LIMITS,
    "~:other-forms": [{ ...AIR_ELEMENTAL, "~:feature": "Storm Forms" }],
    "~:features": ["Drift Form"],
  });
  // The part is stored, so the unchecked row is gone too.
  expect(screen.queryByRole("checkbox", { name: "Circle of the Weathervane Mist Form" })).toBeNull();
  // The skipped row has the new place of its feature.
  expect(skippedOf(useSkippedUses.getState(), WEATHER_PACK).map((id) => parseRowId(id)?.at)).toEqual(["traits/3"]);
}, 20_000);

test("the id of a row ends with its kind, and the rows are worked out again for other creatures", async () => {
  await load([STORM_FORMS]);
  const { plugin } = useHomebrew.getState().packs[0];
  const kinds = (rows: ReturnType<typeof pageRows>) => rows.map((row) => row.kind);
  const creatures = [{ key: "air-elemental", name: "Air Elemental" }];
  expect(kinds(pageRows(plugin, NO_CREATURES))).toEqual(["option"]);
  const rows = pageRows(plugin, creatures);
  expect(kinds(rows)).toEqual(["option", "wild-shape"]);
  expect(pageRows(plugin, creatures)).toBe(rows);
  const parts = { type: SUBCLASSES.slice(2), key: "circle-of-the-weathervane", at: "traits/0", name: "Storm Forms", kind: "wild-shape" } as const;
  expect(rows[1].id).toBe(rowId(parts));
  expect(parseRowId(rows[1].id)).toEqual(parts);
});

test("the offer after an import counts the limits and writes them, and a feature with a cost and forms counts once", async () => {
  await load(ALL);
  const before = stored();
  renderAt("/import");
  const offer = await screen.findByRole("region", { name: "Add the suggested interactivity" }, { timeout: 10_000 });
  expect(within(offer).getByRole("heading").textContent).toBe("5 features have suggested interactivity");
  expect(offer.textContent).toContain("1 is a resource, and 2 are an option of a resource. 3 set the Wild Shape limits of a circle.");
  fireEvent.click(within(offer).getByRole("button", { name: "Add interactivity to the 5 features" }));
  expect(await screen.findByText("Added interactivity to 5 features.", {}, { timeout: 10_000 })).toBeTruthy();
  expect(stored()[WILD_SHAPE]).toEqual({
    "~:limits": DRIFT_LIMITS,
    "~:other-forms": [
      { ...AIR_ELEMENTAL, "~:feature": "Storm Forms" },
      { ...MIST_HOUND, "~:feature": "Mist Form" },
    ],
    "~:features": ["Drift Form"],
  });
  expect(screen.queryByRole("list", { name: "Suggested interactivity" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Undo" }));
  await waitFor(() => expect(stored()).toEqual(before));
}, 20_000);

test("the offer with only the limits of one feature is singular", async () => {
  await load([DRIFT_FORM]);
  renderAt("/import");
  const offer = await screen.findByRole("region", { name: "Add the suggested interactivity" });
  expect(within(offer).getByRole("heading").textContent).toBe("1 feature has suggested interactivity");
  expect(offer.textContent).toContain("Its text says which forms Wild Shape gives. 1 sets the Wild Shape limits of a circle.");
  expect(offer.textContent).not.toMatch(/number of uses|usage trackers/);
  // A limit needs no creature, so the file of the monsters does not load.
  expect(loadMonsters).not.toHaveBeenCalled();
});

test("a load that fails goes on without the creatures of the SRD", async () => {
  await load([DRIFT_FORM, STORM_FORMS]);
  vi.mocked(loadMonsters).mockRejectedValueOnce(new Error("no connection"));
  renderAt(REVIEW);
  expect(await screen.findByRole("checkbox", { name: "Circle of the Weathervane Drift Form" })).toBeTruthy();
  expect(boxes("Storm Forms")).toHaveLength(1);
});

test("My Content counts a feature with other forms when the creatures are there, and loads them only for such a circle", async () => {
  await load([DRIFT_FORM, STORM_FORMS, MIST_FORM], { [WILD_SHAPE]: { "~:limits": [], "~:other-forms": [] } });
  renderAt("/content");
  // Only the cost of Storm Forms.
  expect(await screen.findByRole("link", { name: `Review 1 feature in ${WEATHER_PACK}` })).toBeTruthy();
  expect(loadMonsters).not.toHaveBeenCalled();
  cleanup();

  await load([DRIFT_FORM, STORM_FORMS, { ...STORM_FORMS, "~:name": "Gale", "~:description": "You can use your beast shape to become a wolf." }]);
  let loaded = () => {};
  const file = new Promise<void>((resolve) => {
    loaded = resolve;
  });
  vi.mocked(loadMonsters).mockReturnValueOnce(file);
  renderAt("/content");
  // No count that is too low shows before the creatures are there.
  expect(await screen.findByRole("checkbox", { name: `${WEATHER_PACK} in characters` })).toBeTruthy();
  expect(screen.queryByRole("link", { name: /^Review/ })).toBeNull();
  loaded();
  expect(await screen.findByRole("link", { name: `Review 3 features in ${WEATHER_PACK}` }, { timeout: 10_000 })).toBeTruthy();
  expect(loadMonsters).toHaveBeenCalled();
});
