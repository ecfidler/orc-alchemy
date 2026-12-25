// The pages that show homebrew, with a value of another kind in the fields of an item: no page fails, and nothing
// changes the stored item (ORC-543). A pack keeps an item as its file has it.
import "fake-indexeddb/auto";
import { cleanup, render, waitFor } from "@testing-library/react";
import { createMemoryRouter, RouterProvider, useRouteError } from "react-router";
import { afterEach, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { CompendiumLayout, Entry, HomebrewEntry, TypeList } from "../compendium/Compendium.tsx";
import { engine2014, loadEngine2014, type StoredMap } from "../engine/engine-2014.ts";
import { restorePacks, useHomebrew } from "../state/homebrew.ts";
import { HomebrewBuilder } from "./HomebrewBuilder.tsx";
import { PackPage } from "./PackPage.tsx";
import { ReviewAbilities } from "./ReviewAbilities.tsx";
import { ReviewUses } from "./ReviewUses.tsx";
import { ODD_ITEMS, ODD_MAGIC_ITEM, oddCopies, oddMagicItems } from "./test-odd-values.ts";

/** The error of the page that failed. */
let failure: unknown;
function Failed() {
  failure = useRouteError();
  return <p>The page failed</p>;
}
const ROUTES = [
  {
    path: "/",
    errorElement: <Failed />,
    children: [
      { path: "content/pack/:pack", element: <PackPage /> },
      { path: "content/review-interactivity/:pack", element: <ReviewUses /> },
      { path: "content/review-abilities", element: <ReviewAbilities /> },
      { path: "content/edit/:type/:pack/:key", element: <HomebrewBuilder /> },
      { path: "content/edit/:type/:key", element: <HomebrewBuilder /> },
      {
        path: "compendium",
        element: <CompendiumLayout />,
        children: [
          { path: ":type", element: <TypeList /> },
          { path: ":type/homebrew/:key", element: <HomebrewEntry /> },
          { path: ":type/pack/:pack/:key", element: <Entry /> },
        ],
      },
    ],
  },
];

beforeAll(async () => {
  await loadEngine2014();
  await restorePacks();
});
beforeEach(() => {
  failure = undefined;
  // React writes the error of a page that fails, and jsdom has no scroll.
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  useHomebrew.setState(useHomebrew.getInitialState());
});

/** Opens the page and waits until it shows `shown`, with the text `name` in it, or fails. */
async function open(path: string, shown: string, name = "") {
  render(<RouterProvider router={createMemoryRouter(ROUTES, { initialEntries: [path] })} />);
  await waitFor(() => expect(failure !== undefined || document.querySelector(shown)?.textContent?.includes(name)).toBe(true), { interval: 5 });
  expect(failure, path).toBeUndefined();
  cleanup();
}
const FORM = "form";
const HEADING = "h1";
const ROW = "tbody tr";
/** The first link to an item in a list. */
const LISTED = "main a, tbody a, li a";

/** The store with the items in the pack "Odd". */
function putInPack(type: string, items: readonly StoredMap[]) {
  const plugin = { [`~:orcpub.dnd.e5/${type}`]: Object.fromEntries(items.map((item, i) => [`${item["~:key"]}${i || ""}`, item])) };
  const homebrew = { Odd: plugin };
  const pack = { id: "Odd", rules: "2014" as const, enabled: true, disabledItems: [], plugin, updatedAt: "2026-12-25T00:00:00.000Z" };
  useHomebrew.setState({ packs: [pack], homebrew, content: { homebrew } });
}
const storedPacks = () => JSON.stringify(useHomebrew.getState().packs);
/** The types with entries in the Compendium. */
const IN_COMPENDIUM = ["spell", "race", "subrace", "background", "class", "subclass", "feat", "invocation"];
/** Those with no list of their own. */
const NO_LIST = ["subrace", "subclass"];
const rows = Object.entries(ODD_ITEMS).map(([form, { type, item }]) => ({ form, type, item, key: String(item["~:key"]).slice(2) }));

test.each(rows)("the form of the type $form opens with odd values", async ({ form, type, item, key }) => {
  for (const odd of [item, ...oddCopies(item)]) {
    putInPack(type, [odd]);
    const before = storedPacks();
    await open(`/content/edit/${form}/Odd/${key}`, FORM);
    expect(storedPacks()).toBe(before);
  }
});

test.each(rows.filter(({ form }) => IN_COMPENDIUM.includes(form)))("the Compendium shows the type $form with odd values", async ({ form, type, item, key }) => {
  for (const odd of [item, ...oddCopies(item)]) {
    putInPack(type, [odd]);
    await open(`/compendium/${type}/pack/Odd/${key}`, HEADING, String(item["~:name"]));
  }
  if (NO_LIST.includes(form)) return;
  putInPack(type, oddCopies(item));
  await open(`/compendium/${type}`, LISTED);
});

test.each(rows)("the page of a pack and Review interactivity show the type $form with odd values", async ({ type, item }) => {
  putInPack(type, [item, ...oddCopies(item)]);
  await open("/content/pack/Odd", ROW);
  await open("/content/review-interactivity/Odd", HEADING, "Review");
});

test("each page shows a magic item with odd values", async () => {
  const items = [ODD_MAGIC_ITEM, ...oddMagicItems(ODD_MAGIC_ITEM)].filter((item) => engine2014().validate.magicItem(item).ok);
  expect(items[0]).toBe(ODD_MAGIC_ITEM);
  expect(items.length).toBeGreaterThan(20);
  for (const item of items) {
    const magicItems = [{ id: "odd-blade", enabled: true, updatedAt: "2026-12-25T00:00:00.000Z", item }];
    useHomebrew.setState({ magicItems, magicItemsOn: [item], content: { homebrew: undefined, magicItems: [item] } });
    await open("/content/edit/magicItem/odd-blade", FORM);
    await open("/compendium/magic-items/homebrew/odd-blade", HEADING, "Odd Blade");
    await open("/compendium/magic-items", LISTED);
    await open("/content/review-abilities", HEADING, "Review");
  }
});
