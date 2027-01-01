// The offer of the import log for a pack with resources and options (docs/design/homebrew-forms.md, "After an import",
// ORC-480): the kinds sentence, Add of all three kinds, and Undo.
import "fake-indexeddb/auto";
import { itemAt } from "@orc-alchemy/engine/2014/stored";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, beforeEach, expect, test } from "vitest";
import { loadEngine2014 } from "../engine/engine-2014.ts";
import { NO_CREATURES } from "../engine/monsters.ts";
import { useHomebrew } from "../state/homebrew.ts";
import { reloadSkipped, setSkipped, skippedOf, useSkippedUses } from "../state/skipped-uses.ts";
import { pageRows, suggestedOffer } from "./builders/review-uses.ts";
import { RESOURCE_REVIEW_PACK, resourceReviewOrcbrew } from "./builders/test-review-pack.ts";
import { ImportLog } from "./ImportLog.tsx";

beforeAll(() => loadEngine2014());
beforeEach(() => {
  localStorage.clear();
  reloadSkipped();
});
afterEach(async () => {
  cleanup();
  for (const { id } of useHomebrew.getState().packs) await useHomebrew.getState().remove(id);
  useHomebrew.setState({ lastImport: null, pending: null });
  localStorage.clear();
  reloadSkipped();
});

const OFFER = "Add the suggested interactivity";
const stored = () => useHomebrew.getState().packs.find((p) => p.id === RESOURCE_REVIEW_PACK)!;
const importPack = () => useHomebrew.getState().load(`${RESOURCE_REVIEW_PACK}.orcbrew`, resourceReviewOrcbrew());

function ImportLogPage() {
  const lastImport = useHomebrew((state) => state.lastImport);
  return lastImport && <ImportLog result={lastImport} />;
}
function renderLog() {
  const router = createMemoryRouter(
    [
      { path: "/import", element: <ImportLogPage /> },
      { path: "/elsewhere", element: <p>Elsewhere</p> },
    ],
    { initialEntries: ["/import"] },
  );
  render(<RouterProvider router={router} />);
  return router;
}
/** Skips each row of the pack but the rows that keep returns true for. */
function skipAllBut(keep: (row: ReturnType<typeof pageRows>[number], i: number) => boolean) {
  const rows = pageRows(stored().plugin, NO_CREATURES);
  setSkipped(
    RESOURCE_REVIEW_PACK,
    rows.filter((row, i) => !keep(row, i)).map((row) => row.id),
    [],
  );
}

test("the offer counts the rows it writes, and the three kinds when a suggestion is a resource or an option", async () => {
  await importPack();
  // 16 rows: 15 features and the selection Gadgets. The options are 10 features, Gadgets, and Tricks, whose picks have different costs: it has no row, and its resource writes them.
  expect(suggestedOffer(stored().plugin, [], NO_CREATURES).counts).toEqual({ uses: 1, resources: 4, options: 12, wildShape: 0, features: 15 });
  renderLog();
  const offer = await screen.findByRole("region", { name: OFFER });
  expect(within(offer).getByRole("heading").textContent).toBe("15 features have suggested interactivity");
  expect(offer.textContent).toContain("1 gets a use bubble. 4 are a resource, and 12 are an option of a resource.");
  expect(within(offer).getByRole("button", { name: "Add interactivity to the 15 features" })).toBeTruthy();
});

test("the kinds sentence leaves out a kind with no rows, and is not there with only plain uses", async () => {
  await importPack();
  const firstResource = pageRows(stored().plugin, NO_CREATURES).findIndex((row) => row.kind === "resource");
  // One resource and no option row: no use bubble. Its selection Tricks, with no row, is the one option.
  skipAllBut((_row, i) => i === firstResource);
  renderLog();
  let offer = await screen.findByRole("region", { name: OFFER });
  expect(within(offer).getByRole("heading").textContent).toBe("1 feature has suggested interactivity");
  expect(offer.textContent).toContain("on the sheet. 1 is a resource, and 1 is an option of a resource.");
  expect(within(offer).getByRole("button", { name: "Add interactivity to the feature" })).toBeTruthy();
  expect(within(offer).getByRole("link", { name: "Review it first" })).toBeTruthy();
  cleanup();

  // Only the plain use: today's text, with no kinds sentence.
  localStorage.clear();
  reloadSkipped();
  skipAllBut((row) => row.kind === "uses");
  renderLog();
  offer = await screen.findByRole("region", { name: OFFER });
  expect(offer.textContent).not.toMatch(/use bubble\.|a resource/);
  expect(offer.textContent).toContain("clickable usage trackers on the sheet.");
});

test("Add writes the uses, the resources and the options; Undo stores the items as they were and the offer shows again; Undo goes with the page", async () => {
  await importPack();
  const before = stored().plugin;
  // Overdrive, skipped, comes after the resource features Steam Engine and Focus Reserve, which the add takes out of :traits.
  const overdrive = [pageRows(before, NO_CREATURES).find((row) => row.name === "Tinker Overdrive")!.id];
  setSkipped(RESOURCE_REVIEW_PACK, overdrive, []);
  const { changes } = suggestedOffer(before, overdrive, NO_CREATURES);
  const router = renderLog();
  fireEvent.click(within(await screen.findByRole("region", { name: OFFER })).getByRole("button", { name: "Add interactivity to the 14 features" }));
  expect((await screen.findByText(/^Added interactivity to/, {}, { timeout: 10_000 })).textContent).toBe("Added interactivity to 14 features.");
  expect(screen.queryByRole("region", { name: OFFER })).toBeNull();
  // Each changed item is stored as the offer gives it: a resource and an option are in the pack.
  const after = stored().plugin;
  for (const { contentType, key, item } of changes) expect(itemAt(after, contentType, key)).toEqual(item);
  expect(JSON.stringify(after)).toContain("orc-alchemy.content/resources");
  expect(JSON.stringify(after)).toContain("orc-alchemy.content/cost");
  expect(after).not.toEqual(before);
  // Overdrive moved down two places and stays skipped.
  const skippedAfter = skippedOf(useSkippedUses.getState(), RESOURCE_REVIEW_PACK);
  expect(skippedAfter).toEqual([pageRows(after, NO_CREATURES).find((row) => row.name === "Tinker Overdrive")!.id]);
  expect(skippedAfter).not.toEqual(overdrive);
  expect(suggestedOffer(after, skippedAfter, NO_CREATURES).rows).toEqual([]);

  fireEvent.click(screen.getByRole("button", { name: "Undo" }));
  await screen.findByRole("region", { name: OFFER }, { timeout: 10_000 });
  expect(stored().plugin).toEqual(before);
  expect(skippedOf(useSkippedUses.getState(), RESOURCE_REVIEW_PACK)).toEqual(overdrive);
  expect(screen.queryByText(/^Added interactivity to/)).toBeNull();
  expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();

  // Add again, leave the page and come back: no Undo.
  fireEvent.click(screen.getByRole("button", { name: "Add interactivity to the 14 features" }));
  await screen.findByRole("button", { name: "Undo" }, { timeout: 10_000 });
  await router.navigate("/elsewhere");
  await screen.findByText("Elsewhere");
  await router.navigate("/import");
  await screen.findByRole("region", { name: "Import log" });
  expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
});
