import { cleanup, render, screen, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, expect, test } from "vitest";
import { EntryText, gearLink } from "./EntryText.tsx";
import { type CompendiumIndex, loadSrd, makeIndex, type SrdContent } from "./index.ts";
import type { Block } from "./markdown-blocks.ts";

let index: CompendiumIndex;
let srd: SrdContent;
beforeAll(async () => {
  // A pack spell that the SRD does not have, so that a link can open a pack entry.
  const zap = { "~:key": "~:zap", "~:name": "Zap", "~:option-pack": "x", "~:level": 1 };
  srd = await loadSrd();
  index = makeIndex(srd, { Reef: { "~:orcpub.dnd.e5/spells": { "~:zap": zap } } });
});

afterEach(cleanup);

function show(blocks: Block[], at = index) {
  const router = createMemoryRouter([{ path: "*", element: <EntryText blocks={blocks} index={at} /> }]);
  return render(<RouterProvider router={router} />).container;
}

test("a paragraph, a paragraph with a lead, a list and a small heading", () => {
  const box = show([
    "A plain paragraph.",
    { lead: "Clockwork Toy", text: "This toy is a clockwork animal." },
    { lead: "Hit Dice:", text: "1d12 per barbarian level" },
    { list: ["One.", "Two."] },
    { heading: "Draconic Ancestry" },
  ]);
  expect([...box.querySelectorAll("p")].map((p) => p.textContent)).toEqual([
    "A plain paragraph.",
    "Clockwork Toy. This toy is a clockwork animal.",
    "Hit Dice: 1d12 per barbarian level",
  ]);
  // The lead is bold, with a period after it unless it has its own end mark.
  expect([...box.querySelectorAll("b")].map((b) => b.textContent)).toEqual(["Clockwork Toy.", "Hit Dice:"]);
  expect(
    within(screen.getByRole("list"))
      .getAllByRole("listitem")
      .map((li) => li.textContent),
  ).toEqual(["One.", "Two."]);
  expect(screen.getByRole("heading", { name: "Draconic Ancestry" })).toBeTruthy();
});

test("a table has its column headings, and the small heading before it as its name", () => {
  show([
    { heading: "Draconic Ancestry" },
    { table: { columns: ["Dragon", "Damage Type"], rows: [["Black", "_Acid_"]] } },
    { table: { columns: ["d6", "Bond"], rows: [["1", "I would die."]] } },
  ]);
  const [first, second] = screen.getAllByRole("table");
  expect(screen.getByRole("table", { name: "Draconic Ancestry" })).toBe(first);
  expect(
    within(first)
      .getAllByRole("columnheader")
      .map((th) => th.textContent),
  ).toEqual(["Dragon", "Damage Type"]);
  expect(within(first).getByRole("rowheader").textContent).toBe("Black");
  expect(within(first).getByRole("cell").querySelector("i")?.textContent).toBe("Acid");
  expect(screen.getByRole("table", { name: "d6, Bond" })).toBe(second);
});

test("the marks: italic text, and a marked link inside italic text", () => {
  const box = show(["You know the _[[spells:thaumaturgy|thaumaturgy]]_ cantrip and _a word_."]);
  expect(box.textContent).toBe("You know the thaumaturgy cantrip and a word.");
  expect([...box.querySelectorAll("i")].map((i) => i.textContent)).toEqual(["thaumaturgy", "a word"]);
  expect(screen.getByRole("link", { name: "thaumaturgy" }).closest("i")).toBeTruthy();
});

test("a marked link opens the entry of the item that a character gets for its key, with an underline", () => {
  show(["The [[classes:wizard|wizard]] list, [[spells:darkness|darkness]] and [[spells:zap|zap]]."]);
  const link = screen.getByRole("link", { name: "wizard" });
  expect(link.getAttribute("href")).toBe("/compendium/classes/srd/wizard");
  expect(link.className).toBe("underline");
  expect(screen.getByRole("link", { name: "darkness" }).getAttribute("href")).toBe("/compendium/spells/srd/darkness");
  expect(screen.getByRole("link", { name: "zap" }).getAttribute("href")).toBe("/compendium/spells/pack/Reef/zap");
});

test("a marked link with no item, or with a type word that the Compendium does not have, is plain text with no mark", () => {
  const box = show(["Cast [[spells:tsunami|tsunami]] or [[potions:healing|a potion]]."]);
  expect(screen.queryByRole("link")).toBeNull();
  expect(box.textContent).toBe("Cast tsunami or a potion.");
});

test("a mark of a weapon, gear or a magic item opens its entry (ORC-566, ORC-567)", () => {
  const box = show(["It burns on a flask of [[gear:oil|oil]]; throw a [[weapons:dagger|dagger]] from a [[magic-items:bag-of-holding|bag]]."]);
  expect(screen.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
    "/compendium/gear/srd/oil",
    "/compendium/weapons/srd/dagger",
    "/compendium/magic-items/srd/bag-of-holding",
  ]);
  expect(box.textContent).toBe("It burns on a flask of oil; throw a dagger from a bag.");
});

test("the link of a gear item: none for an item outside SRD 5.1, and none with no index (ORC-566)", () => {
  expect(gearLink(index, "torch")).toBe("/compendium/gear/srd/torch");
  expect(gearLink(index, "purse")).toBeUndefined();
  expect(gearLink(undefined, "torch")).toBeUndefined();
});

test("a mark of a pact boon opens the entry of the Warlock at the Pact Boon feature", () => {
  show(["Take the [[boons:pact-of-the-tome|Pact of the Tome]] or the [[boons:pact-of-the-tide|Pact of the Tide]]."]);
  expect(screen.getByRole("link", { name: "Pact of the Tome" }).getAttribute("href")).toBe("/compendium/classes/srd/warlock#pact-boon");
  // No boon has the key.
  expect(screen.queryByRole("link", { name: "Pact of the Tide" })).toBeNull();
  cleanup();
  // A pack boon: each Warlock entry shows it, so the mark opens the Warlock that a character gets.
  const boon = { "~:key": "~:pact-of-the-tide", "~:name": "Pact of the Tide", "~:option-pack": "x" };
  const warlock = { "~:key": "~:warlock", "~:name": "Warlock", "~:option-pack": "x" };
  const withPack = makeIndex(srd, { Reef: { "~:orcpub.dnd.e5/boons": { "~:tide": boon }, "~:orcpub.dnd.e5/classes": { "~:warlock": warlock } } });
  show(["Take the [[boons:pact-of-the-tome|Pact of the Tome]] or the [[boons:pact-of-the-tide|Pact of the Tide]]."], withPack);
  expect(screen.getByRole("link", { name: "Pact of the Tome" }).getAttribute("href")).toBe("/compendium/classes/srd/warlock#pact-boon");
  expect(screen.getByRole("link", { name: "Pact of the Tide" }).getAttribute("href")).toBe("/compendium/classes/pack/Reef/warlock#pact-boon");
});

test("a damage type is ink in an entry: only the character sheet has the colors (ORC-649)", () => {
  const container = show(["You have resistance to cold damage."]);
  expect(container.textContent).toBe("You have resistance to cold damage.");
  expect(container.querySelector("[style]")).toBeNull();
});
