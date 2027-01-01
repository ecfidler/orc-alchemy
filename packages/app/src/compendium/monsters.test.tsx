// The monsters of the Compendium (ORC-87, docs/design/compendium.md "The monsters"): the list with its filters, the entry,
// and the links of the part "Forms".

import "fake-indexeddb/auto";
import { pickOption } from "@orc-alchemy/ui/testing";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterAll, afterEach, beforeAll, expect, test } from "vitest";
import { loadEngine2014, type StoredMap } from "../engine/engine-2014.ts";
import { routes } from "../routes/routes.tsx";
import { useHomebrew } from "../state/homebrew.ts";

const TYPE = "~:orcpub.dnd.e5/monsters";
const packMonster = (key: string, name: string, more: StoredMap = {}): StoredMap => ({
  "~:key": `~:${key}`,
  "~:name": name,
  "~:option-pack": "Reef",
  "~:size": "~:small",
  "~:type": "~:beast",
  ...more,
});

beforeAll(async () => {
  await loadEngine2014();
  const { saveItem } = useHomebrew.getState();
  await saveItem("Reef", TYPE, packMonster("lantern-moth", "Lantern Moth", { "~:speed": "10 ft., fly 40 ft." }));
  // A pack monster with the key of an SRD monster: a character gets it.
  await saveItem("Reef", TYPE, packMonster("wolf", "Reef Wolf", { "~:challenge": 2, "~:description": "It hunts the [[spells:light|tide]]." }));
});
afterEach(cleanup);
afterAll(() => useHomebrew.getState().remove("Reef"));

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return () => decodeURIComponent(router.state.location.pathname + router.state.location.search);
}
const count = (text: string) => waitFor(() => expect(document.querySelector("span[aria-live=polite]")?.textContent).toBe(text));
const names = () =>
  within(screen.getByRole("table"))
    .getAllByRole("rowheader")
    .map((cell) => cell.textContent);
const cells = (name: string) =>
  [...within(screen.getByRole("table")).getByRole("link", { name }).closest("tr")!.querySelectorAll("th, td")].map((cell) => cell.textContent);
const heading = (name: string) => screen.findByRole("heading", { level: 1, name });

test("the list: the columns, the cells, and a monster with no challenge rating, whose cell is empty", async () => {
  renderAt("/compendium/monsters");
  await count("319 monsters");
  expect(screen.getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual(["Name", "Challenge rating", "Type", "Size", "Source"]);
  expect(cells("Wolf")).toEqual(["Wolf", "1/4", "Beast", "Medium", "SRD"]);
  expect(cells("Lantern Moth")).toEqual(["Lantern Moth", "", "Beast", "Small", "Reef"]);
  expect(cells("Swarm of Bats")).toEqual(["Swarm of Bats", "1/4", "Swarm of Tiny beasts", "Medium", "SRD"]);
  expect(names()[0]).toBe("Aboleth");
});

test("the list has 317 monsters of the SRD", async () => {
  renderAt("/compendium/monsters?source=srd");
  await count("317 monsters");
});

test("the heading Challenge rating sorts by the number, with the empty cell last in each order", async () => {
  const address = renderAt("/compendium/monsters");
  await count("319 monsters");
  const sort = () => fireEvent.click(within(screen.getByRole("table")).getByRole("button", { name: /^Challenge rating/ }));
  sort();
  expect(names().at(-1)).toBe("Lantern Moth");
  expect(names().at(-2)).toBe("Tarrasque");
  expect(address()).toBe("/compendium/monsters?sort=cr");
  sort();
  expect([names()[0], names().at(-1)]).toEqual(["Tarrasque", "Lantern Moth"]);
  expect(address()).toBe("/compendium/monsters?sort=-cr");
});

test("Climbs and Flies: the address, and the monsters with the two movements", async () => {
  const address = renderAt("/compendium/monsters");
  await count("319 monsters");
  for (const name of ["Climbs", "Flies"]) fireEvent.click(screen.getByRole("button", { name }));
  expect(address()).toBe("/compendium/monsters?movement=climb,fly");
  expect(names()).toContain("Adult Red Dragon");
  expect(names()).not.toContain("Giant Spider");
});

test("From and To: a limit leaves out a monster with no challenge rating, and Clear filters clears them", async () => {
  const address = renderAt("/compendium/monsters?type=beast");
  await waitFor(() => expect(names()).toContain("Lantern Moth"));
  const rating = within(screen.getByRole("group", { name: "Challenge rating" }));
  await pickOption(rating.getByRole("combobox", { name: "To" }), "1");
  expect(address()).toBe("/compendium/monsters?type=beast&cr-to=1");
  expect(names()).not.toContain("Lantern Moth");
  expect(names()).not.toContain("Reef Wolf");
  await pickOption(rating.getByRole("combobox", { name: "From" }), "1/2");
  expect(names()).toContain("Ape");
  expect(names()).not.toContain("Wolf");
  fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
  await count("319 monsters");
});

test("the entry of a Mage: the line of the kind, the stat block, and its spells as links", async () => {
  renderAt("/compendium/monsters/srd/mage");
  await heading("Mage");
  expect(screen.getByText("Medium humanoid (any race), any alignment")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "fireball" })).toHaveAttribute("href", "/compendium/spells/srd/fireball");
  expect(screen.getByRole("heading", { level: 2, name: "Actions" })).toBeInTheDocument();
  expect(document.body.textContent).not.toContain("[[");
});

test("the entry of a dragon has its legendary actions, and a limit is text", async () => {
  renderAt("/compendium/monsters/srd/adult-red-dragon");
  await heading("Adult Red Dragon");
  expect(screen.getByRole("heading", { level: 2, name: "Legendary actions" })).toBeInTheDocument();
  expect(document.body.textContent).toContain("Fire Breath (Recharge 5–6)");
  expect(screen.queryByRole("button", { name: /Fire Breath/ })).toBeNull();
});

test("the entry of a pack monster, whose Edit button opens the Monster form; the SRD entry names the pack that a character gets", async () => {
  const address = renderAt("/compendium/monsters/pack/Reef/lantern-moth");
  await heading("Lantern Moth");
  expect(screen.getByText("Small beast")).toBeInTheDocument();
  expect(document.body.textContent).toContain("Speed 10 ft., fly 40 ft.");
  expect(screen.getByText("The pack gives no text for this monster.")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("link", { name: /^Edit/ }));
  expect(address()).toMatch(/^\/content\/edit\/monster\/Reef\/lantern-moth/);
  cleanup();
  renderAt("/compendium/monsters/srd/wolf");
  await heading("Wolf");
  expect(screen.getByRole("link", { name: /Reef/ })).toHaveAttribute("href", "/compendium/monsters/pack/Reef/wolf");
});

/** Follows the link of the part "Forms" of an entry, and gives the address and the names of the list. */
async function followForms(path: string, title: string, link: string) {
  const address = renderAt(path);
  await heading(title);
  const part = screen.getByRole("heading", { name: "Forms" });
  fireEvent.click(within(part.parentElement!).getByRole("link", { name: link }));
  await heading("Monsters");
  await waitFor(() => expect(names().length).toBeGreaterThan(50));
  return { address: address(), names: names() };
}

test("the part Forms of Wild Shape and of the four spells opens the list with its filters", async () => {
  const wildShape = await followForms("/compendium/classes/srd/druid", "Druid", "beasts");
  expect(wildShape.address).toBe("/compendium/monsters?type=beast&cr-to=1");
  cleanup();
  const polymorph = await followForms("/compendium/spells/srd/polymorph", "Polymorph", "beasts");
  expect(polymorph.address).toBe("/compendium/monsters?type=beast");
  cleanup();
  const animalShapes = await followForms("/compendium/spells/srd/animal-shapes", "Animal Shapes", "beasts");
  expect(animalShapes.names).toContain("Ape");
  expect(animalShapes.names).not.toContain("Elephant");
  cleanup();
  const truePolymorph = await followForms("/compendium/spells/srd/true-polymorph", "True Polymorph", "monsters");
  expect(truePolymorph.address).toBe("/compendium/monsters");
  cleanup();
  const shapechange = await followForms("/compendium/spells/srd/shapechange", "Shapechange", "monsters");
  expect(shapechange.names).toContain("Adult Red Dragon");
  expect(shapechange.names).not.toContain("Lich");
  expect(shapechange.names).not.toContain("Iron Golem");
});

test("the table of Wild Shape on the Druid entry links to its three beasts; another spell has no part Forms", async () => {
  renderAt("/compendium/classes/srd/druid");
  await heading("Druid");
  for (const [name, key] of [
    ["Wolf", "wolf"],
    ["Crocodile", "crocodile"],
    ["Giant eagle", "giant-eagle"],
  ])
    expect(screen.getByRole("link", { name })).toHaveAttribute("href", `/compendium/monsters/${key === "wolf" ? "pack/Reef" : "srd"}/${key}`);
  cleanup();
  renderAt("/compendium/spells/srd/fireball");
  await heading("Fireball");
  expect(screen.queryByRole("heading", { name: "Forms" })).toBeNull();
});
