// The class list, the class entry and the subclass entry (ORC-397).

import "fake-indexeddb/auto";
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterAll, afterEach, beforeAll, expect, test, vi } from "vitest";
import { classEntrySteps, knownClassEntry } from "../engine/class-detail.ts";
import { engine, loadEngine } from "../engine/engine.ts";
import { routes } from "../routes/routes.tsx";
import { CLASS_TABLES_KEY, storedClassEntry } from "../state/class-tables.ts";
import { useHomebrew } from "../state/homebrew.ts";

type Rec = Record<string, unknown>;
const packItem = (key: string, name: string, more: Rec = {}): Rec => ({ "~:key": `~:${key}`, "~:name": name, "~:option-pack": "x", ...more });
const trait = (name: string, level?: number, description?: string) => ({
  "~:name": name,
  ...(level !== undefined && { "~:level": level }),
  ...(description !== undefined && { "~:description": description }),
});

beforeAll(async () => {
  await loadEngine();
  const { saveItem } = useHomebrew.getState();
  await saveItem(
    "Forge",
    "~:orcpub.dnd.e5/selections",
    packItem("gadgets", "Gadgets", { "~:options": [{ "~:name": "Spring", "~:description": "It jumps." }, { "~:name": "Lamp" }, { "~:name": "Hook" }] }),
  );
  // A half caster with the spell list of the Wizard, a level selection, and a trait with no level.
  await saveItem(
    "Forge",
    "~:orcpub.dnd.e5/classes",
    packItem("tinker", "Tinker", {
      "~:help": "Tinkers build things. They also fix them.",
      "~:hit-die": 8,
      "~:subclass-level": 3,
      "~:subclass-title": "Workshop",
      "~:profs": { "~:save": { "~:int": true, "~:con": true } },
      "~:spellcasting": { "~:level-factor": 2, "~:ability": "~:int", "~:spell-list-kw": "~:wizard" },
      "~:level-selections": [
        { "~:type": "~:gadgets", "~:level": 2, "~:num": 2 },
        { "~:type": "~:gadgets", "~:level": 5, "~:num": 1 },
      ],
      "~:traits": [
        trait("Loose Screw"),
        trait("Overclock", 5, "You work fast."),
        // Uses that change with the proficiency bonus.
        { ...trait("Tool Sense", 1, "You know tools."), "~:frequency": { "~:units": "~:orcpub.dnd.e5.units/long-rest", "~:amount": { "~:prof-bonus": true } } },
      ],
    }),
  );
  await saveItem("Forge", "~:orcpub.dnd.e5/classes", packItem("blank", "Blank"));
  // Two pack boons: one with the key of an SRD boon, and one with no text.
  await saveItem("Forge", "~:orcpub.dnd.e5/boons", packItem("tide", "Pact of the Blade", { "~:description": "Your blade is a wave." }));
  await saveItem("Forge", "~:orcpub.dnd.e5/boons", packItem("quiet", "Pact of the Hush"));
  await saveItem(
    "Forge",
    "~:orcpub.dnd.e5/subclasses",
    packItem("clockwork", "Clockwork", {
      "~:class": "~:tinker",
      "~:traits": [trait("Wind Up", 3, "You wind a spring.")],
    }),
  );
  // A pack subclass of an SRD class, with spells.
  await saveItem(
    "Forge",
    "~:orcpub.dnd.e5/subclasses",
    packItem("anvil", "Anvil Domain", {
      "~:class": "~:cleric",
      "~:help": "Clerics of the anvil.",
      "~:cleric-spells": { "~i0": { "~i0": "~:light" }, "~i2": { "~i0": "~:aid" }, "~i1": { "~i0": "~:shield", "~i1": "~:no-such-spell" } },
      "~:level-modifiers": [{ "~:type": "~:spell", "~:level": 3, "~:value": { "~:key": "~:knock" } }],
      "~:traits": [trait("Hammer Blessing", 6, "Your hammer shines."), trait("Forge Bond", 1, "You know the forge.")],
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  localStorage.clear();
});

afterAll(async () => {
  await useHomebrew.getState().remove("Forge");
});

function renderAt(path: string) {
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
}
const heading = async (name: string) => expect(await screen.findByRole("heading", { level: 1, name })).toBeTruthy();
/** The facts as "Label: value". */
const facts = () =>
  [...document.querySelectorAll("dl > div")].map((fact) => `${fact.querySelector("dt")?.textContent}: ${fact.querySelector("dd")?.textContent}`);
const parts = () => screen.queryAllByRole("heading", { level: 2 }).map((h) => h.textContent);
const features = () => screen.queryAllByRole("heading", { level: 3 }).map((h) => `${h.textContent}, ${h.nextElementSibling?.textContent}`);
/** The address of the last link with the name: the text of a class can name a subclass before the part of the subclasses. */
const href = (name: string) => screen.getAllByRole("link", { name }).at(-1)?.getAttribute("href");
/** The rows of the level table, each as its cells with "|" between them. */
const tableRows = (name: string) =>
  within(screen.getByRole("table", { name }))
    .getAllByRole("row")
    .map((row) => [...row.querySelectorAll("th, td")].map((cell) => cell.textContent).join("|"));

test("the class list: a card for each class in the order of the names, with the sentence and the source, and no icon for a pack class", async () => {
  renderAt("/compendium/classes");
  const cards = within(await screen.findByRole("list", { name: "Classes" })).getAllByRole("listitem");
  expect(cards.map((card) => within(card).getByRole("heading").textContent)).toEqual([
    "Barbarian",
    "Bard",
    "Blank",
    "Cleric",
    "Druid",
    "Fighter",
    "Monk",
    "Paladin",
    "Ranger",
    "Rogue",
    "Sorcerer",
    "Tinker",
    "Warlock",
    "Wizard",
  ]);
  const [barbarian, , blank] = cards;
  const tinker = cards[11];
  expect([...barbarian.querySelectorAll("p")].map((p) => p.textContent)).toEqual(["A fierce warrior who can enter a battle rage.", "SRD"]);
  expect(barbarian.querySelector(".ui-icon")).not.toBeNull();
  expect(within(barbarian).getByRole("link").getAttribute("href")).toBe("/compendium/classes/srd/barbarian");
  // The first sentence of the help. The place of the icon is there, with no icon.
  expect([...tinker.querySelectorAll("p")].map((p) => p.textContent)).toEqual(["Tinkers build things.", "Forge"]);
  expect(tinker.querySelector(".ui-icon")).toBeNull();
  expect(tinker.firstElementChild?.tagName).toBe("SPAN");
  expect([...blank.querySelectorAll("p")].map((p) => p.textContent)).toEqual(["", "Forge"]);
  expect(within(tinker).getByRole("link").getAttribute("href")).toBe("/compendium/classes/pack/Forge/tinker");
});

test("an SRD class entry: the parts in order from the file, with no build of a character", async () => {
  const evaluate = vi.spyOn(engine(), "evaluate");
  renderAt("/compendium/classes/srd/barbarian");
  await heading("Barbarian");
  expect(await screen.findByText("A fierce warrior who can enter a battle rage.")).toBeTruthy();
  // The class icon is before the name.
  expect(screen.getByRole("heading", { level: 1 }).querySelector(".ui-icon")).not.toBeNull();
  expect(facts().slice(0, 3)).toEqual(["Hit die: d12", "Hit points at level 1: 12 + your Constitution modifier", "Saving throws: Strength, Constitution"]);
  expect(facts().map((fact) => fact.split(":")[0])).toEqual([
    "Hit die",
    "Hit points at level 1",
    "Saving throws",
    "Armor and weapons",
    "Skills",
    "Starting equipment",
  ]);
  // No Spells part: the class has no spell list.
  expect(parts()).toEqual(["Level table", "Primal Path", "Features"]);
  // The line "On this page" links each part, and "Path feature" opens the subclasses (ORC-407).
  const nav = screen.getByRole("navigation", { name: "On this page" });
  expect(
    within(nav)
      .getAllByRole("link")
      .map((a) => `${a.textContent} ${a.getAttribute("href")}`),
  ).toEqual(["Level table #part-level-table", "Primal Path #part-subclasses", "Features #part-features"]);
  expect(href("Path feature")).toBe("#part-subclasses");
  const rows = tableRows("Barbarian by level");
  expect(rows.slice(0, 2)).toEqual(["Level|Proficiency Bonus|Features|Rages|Rage Damage", "1st|+2|Rage, Unarmored Defense|2|+2"]);
  expect(rows).toHaveLength(21);
  expect(rows[20]).toBe("20th|+6|Primal Champion|Unlimited|+4");
  // A name of the Features column opens the feature on the page.
  expect(href("Rage")).toBe("#rage");
  expect(document.getElementById("rage")?.textContent).toBe("Rage");
  expect(features().slice(0, 3)).toEqual(["Rage, Level 1", "Unarmored Defense, Level 1", "Reckless Attack, Level 2"]);
  expect(href("Path of the Berserker")).toBe("/compendium/subclasses/srd/path-of-the-berserker");
  expect(evaluate).not.toHaveBeenCalled();
});

test("a caster: the spell slot columns under one heading, the link to its spells, and a pack subclass with its source", async () => {
  renderAt("/compendium/classes/srd/cleric");
  await heading("Cleric");
  const table = await screen.findByRole("table", { name: "Cleric by level" });
  const headings = within(table)
    .getAllByRole("columnheader")
    .map((th) => th.textContent);
  expect(headings).toEqual([
    "Level",
    "Proficiency Bonus",
    "Features",
    "Cantrips Known",
    "Spell slots per spell level",
    ...["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th", "9th"],
  ]);
  expect(within(table).getByRole("columnheader", { name: "Spell slots per spell level" }).getAttribute("colspan")).toBe("9");
  expect(tableRows("Cleric by level")[2]).toBe("1st|+2|Spellcasting, Divine Domain|3|2|—|—|—|—|—|—|—|—");
  // "Channel Divinity (1/rest)" opens Channel Divinity.
  expect(href("Channel Divinity (1/rest)")).toBe("#channel-divinity");
  expect(parts()).toEqual(["Level table", "Divine Domain", "Features", "Spells"]);
  expect(href("Cleric spells")).toBe("/compendium/spells?class=cleric");
  const subclasses = screen.getByRole("heading", { level: 2, name: "Divine Domain" }).closest("section")!;
  expect(
    within(subclasses)
      .getAllByRole("listitem")
      .map((li) => li.textContent),
  ).toEqual(["Life Domain", "Anvil Domain (Forge)"]);
  expect(href("Anvil Domain")).toBe("/compendium/subclasses/pack/Forge/anvil-domain");
});

test("a table name in the singular links to the feature in the plural: Signature Spell (ORC-407)", async () => {
  renderAt("/compendium/classes/srd/wizard");
  await heading("Wizard");
  await screen.findByRole("table", { name: "Wizard by level" });
  expect(href("Signature Spell")).toBe("#signature-spells");
});

test("the Warlock: its two plain slot columns, the Pact Boon feature with the boons at its id, and the link to the invocations", async () => {
  renderAt("/compendium/classes/srd/warlock");
  await heading("Warlock");
  await screen.findByRole("table", { name: "Warlock by level" });
  const rows = tableRows("Warlock by level");
  expect(rows[0]).toBe("Level|Proficiency Bonus|Features|Cantrips Known|Spells Known|Spell Slots|Slot Level|Invocations Known");
  expect(rows[3]).toBe("3rd|+2|Pact Boon|2|4|2|2nd|2");
  expect(href("Pact Boon")).toBe("#pact-boon");
  const boon = document.getElementById("pact-boon")!.closest("section")!;
  expect(boon.textContent).toContain("Pact of the Chain.");
  expect(boon.textContent).toContain("Your Pact Boon");
  // The pack boons come after the SRD boons, each with its source and its Edit button, also a pack boon with the key of an SRD boon.
  expect([...boon.querySelectorAll("b")].map((b) => b.textContent).slice(-2)).toEqual(["Pact of the Blade.", "Pact of the Hush."]);
  expect(boon.textContent).toMatch(
    /Book of Shadows.*Pact of the Blade\. Your blade is a wave\.SourceForgeEdit.*Pact of the Hush\. The pack gives no text for this pact boon\.SourceForgeEdit$/s,
  );
  expect(
    within(boon)
      .getAllByRole("link", { name: "Edit" })
      .map((a) => a.getAttribute("href")),
  ).toEqual(["/content/edit/boon/Forge/tide", "/content/edit/boon/Forge/quiet"]);
  expect(parts()).toEqual(["Level table", "Otherworldly Patron", "Features", "Spells", "Eldritch invocations"]);
  expect(href("All eldritch invocations")).toBe("/compendium/invocations");
  expect(href("Warlock spells")).toBe("/compendium/spells?class=warlock");
});

test("a pack Warlock shows the pack boons after its last feature, with the id of the Pact Boon feature on the first; a mark of a boon opens the Warlock that shows it", async () => {
  await useHomebrew
    .getState()
    .saveItem("Forge", "~:orcpub.dnd.e5/classes", packItem("warlock", "Warlock", { "~:traits": [trait("Hex Sense", 1, "You sense hexes.")] }));
  renderAt("/compendium/classes/pack/Forge/warlock");
  await heading("Warlock");
  // The features show once the engine made the level table.
  const first = await waitFor(() => {
    const boon = document.getElementById("pact-boon");
    if (boon === null) throw new Error("No Pact Boon place yet");
    return boon;
  });
  expect(first.textContent).toMatch(/^Pact of the Blade\. Your blade is a wave\./);
  expect(first.closest("section")!.querySelector("h3")?.textContent).toBe("Hex Sense");
  // A Pact Boon trait at another level keeps the id, and no pack boon has it too.
  const traits = [trait("Hex Sense", 1, "You sense hexes."), trait("Pact Boon", 2, "Your own boon.")];
  await act(() => useHomebrew.getState().saveItem("Forge", "~:orcpub.dnd.e5/classes", packItem("warlock", "Warlock", { "~:traits": traits })));
  await waitFor(() => expect(document.querySelector("h3#pact-boon")?.textContent).toBe("Pact Boon"));
  expect(document.querySelectorAll("#pact-boon")).toHaveLength(1);
  cleanup();
  // The SRD text marks an SRD boon: only the SRD Warlock shows it. A character gets the pack Warlock.
  renderAt("/compendium/invocations/srd/voice-of-the-chain-master");
  await heading("Voice of the Chain Master");
  await screen.findByText(/communicate telepathically/);
  expect(href("Pact of the Chain")).toBe("/compendium/classes/srd/warlock#pact-boon");
  expect(href("Warlock")).toBe("/compendium/classes/pack/Forge/warlock");
  await act(() => useHomebrew.getState().removeItem("Forge", "~:orcpub.dnd.e5/classes", "~:warlock"));
});

test("a pack class: the record at once with the wait line, then the proficiencies, the level table of the engine and the parts below it", async () => {
  renderAt("/compendium/classes/pack/Forge/tinker");
  await heading("Tinker");
  // The wait: the line is in the place of the proficiencies and the table, and the parts from the record show (ORC-407).
  expect(screen.getByText("Making the level table").getAttribute("role")).toBe("status");
  expect(screen.getByText(/Tinkers build things/)).toBeTruthy();
  expect(facts()).toEqual(["Hit die: d8", "Hit points at level 1: 8 + your Constitution modifier"]);
  expect(parts()).toEqual(["Workshop", "Features", "Spells"]);

  const table = await screen.findByRole("table", { name: "Tinker by level" }, { timeout: 20_000 });
  expect(screen.queryByText("Making the level table")).toBeNull();
  // The class gives no armor and no weapons, so that fact has no line.
  expect(facts().slice(2)).toEqual(["Saving throws: Constitution, Intelligence"]);
  const headings = within(table)
    .getAllByRole("columnheader")
    .map((th) => th.textContent);
  expect(headings).toEqual([
    "Level",
    "Proficiency bonus",
    "Features",
    "Gadgets",
    "Tool Sense",
    "Spell slots per spell level",
    "1st",
    "2nd",
    "3rd",
    "4th",
    "5th",
  ]);
  const rows = tableRows("Tinker by level").slice(2);
  expect(rows).toHaveLength(20);
  // The engine gives a trait with no level at level 1.
  expect(rows[0]).toBe("1st|+2|Loose Screw, Tool Sense|—|2|—|—|—|—|—");
  // The sum of the level selections up to the level, the uses of the level, and the slots of a half caster.
  expect(rows[1].split("|").slice(3)).toEqual(["2", "2", "2", "—", "—", "—", "—"]);
  expect(rows[4].split("|").slice(3)).toEqual(["3", "3", "4", "2", "—", "—", "—"]);
  expect(rows[19].split("|").slice(3)).toEqual(["3", "6", "4", "3", "3", "3", "2"]);
  expect(href("Tool Sense")).toBe("#tool-sense");
  // The traits in the order of the levels, then the trait with no level.
  expect(features()).toEqual(["Tool Sense, Level 1", "Overclock, Level 5", "Loose Screw, undefined"]);
  expect(parts()).toEqual(["Level table", "Workshop", "Features", "Spells"]);
  // The class uses the spell list of the Wizard.
  expect(href("Wizard spells")).toBe("/compendium/spells?class=wizard");
  expect(href("Clockwork")).toBe("/compendium/subclasses/pack/Forge/clockwork");

  // A second visit has no wait.
  cleanup();
  renderAt("/compendium/classes/pack/Forge/tinker");
  await heading("Tinker");
  expect(screen.queryByText("Making the level table")).toBeNull();
  expect(screen.getByRole("table", { name: "Tinker by level" })).toBeTruthy();
}, 30_000);

test("a pack class with stored parts of this build and this content has no wait, and the engine does not make them again (ORC-408)", async () => {
  vi.stubEnv("VITE_BUILD_COMMIT", "0123abc");
  // A new class, so the app has no parts of it in memory.
  await act(() => useHomebrew.getState().saveItem("Forge", "~:orcpub.dnd.e5/classes", packItem("keeper", "Keeper")));
  const made = JSON.stringify(["0123abc", useHomebrew.getState().fingerprint]);
  const parts = {
    proficiencies: [{ label: "Skills", value: "Choose 2 from the stored list" }],
    table: { columns: ["Level", "Stored"], rows: [["1st", "yes"]] },
  };
  localStorage.setItem(CLASS_TABLES_KEY, JSON.stringify({ made, entries: { keeper: parts } }));
  const build = vi.spyOn(engine(), "evaluate");
  renderAt("/compendium/classes/pack/Forge/keeper");
  await heading("Keeper");
  expect(screen.queryByText("Making the level table")).toBeNull();
  expect(tableRows("Keeper by level")).toEqual(["Level|Stored", "1st|yes"]);
  expect(facts()).toEqual(["Skills: Choose 2 from the stored list"]);
  expect(build).not.toHaveBeenCalled();

  // Parts of another build, parts of another content, and a value that is not well formed read as none.
  const { fingerprint } = useHomebrew.getState();
  expect(storedClassEntry(fingerprint, "keeper")).toEqual(parts);
  expect(storedClassEntry(fingerprint, "tinker")).toBeUndefined();
  expect(storedClassEntry(`${fingerprint} `, "keeper")).toBeUndefined();
  vi.stubEnv("VITE_BUILD_COMMIT", "4567def");
  expect(storedClassEntry(fingerprint, "keeper")).toBeUndefined();
  vi.stubEnv("VITE_BUILD_COMMIT", "0123abc");
  localStorage.setItem(CLASS_TABLES_KEY, "{not json");
  expect(storedClassEntry(fingerprint, "keeper")).toBeUndefined();
  localStorage.setItem(CLASS_TABLES_KEY, JSON.stringify({ made, entries: { keeper: { table: null } } }));
  expect(storedClassEntry(fingerprint, "keeper")).toBeUndefined();
  await act(() => useHomebrew.getState().removeItem("Forge", "~:orcpub.dnd.e5/classes", "~:keeper"));
});

test("the made parts of a pack class are stored for the build and the content, and a build with no commit stores nothing (ORC-408)", async () => {
  // No commit: nothing is stored.
  vi.stubEnv("VITE_BUILD_COMMIT", "");
  await act(() => useHomebrew.getState().saveItem("Forge", "~:orcpub.dnd.e5/classes", packItem("warder", "Warder")));
  renderAt("/compendium/classes/pack/Forge/warder");
  await screen.findByRole("table", { name: "Warder by level" }, { timeout: 20_000 });
  expect(localStorage.getItem(CLASS_TABLES_KEY)).toBeNull();
  cleanup();

  vi.stubEnv("VITE_BUILD_COMMIT", "0123abc");
  await act(() => useHomebrew.getState().saveItem("Forge", "~:orcpub.dnd.e5/classes", packItem("sentry", "Sentry")));
  const { fingerprint } = useHomebrew.getState();
  renderAt("/compendium/classes/pack/Forge/sentry");
  const table = await screen.findByRole("table", { name: "Sentry by level" }, { timeout: 20_000 });
  const stored = storedClassEntry(fingerprint, "sentry");
  expect(stored).toEqual(knownClassEntry(useHomebrew.getState().content, "sentry"));
  expect(stored?.table?.rows).toHaveLength(20);
  expect(stored?.table?.columns).toEqual(
    within(table)
      .getAllByRole("columnheader")
      .map((th) => th.textContent),
  );

  // A change of the content: the stored parts are of another content.
  await act(() => useHomebrew.getState().removeItem("Forge", "~:orcpub.dnd.e5/classes", "~:warder"));
  expect(storedClassEntry(useHomebrew.getState().fingerprint, "sentry")).toBeUndefined();
  await act(() => useHomebrew.getState().removeItem("Forge", "~:orcpub.dnd.e5/classes", "~:sentry"));
}, 60_000);

test("a pack class that the engine cannot build: the line in the place of the table, and the other parts", async () => {
  vi.spyOn(engine(), "addLevel").mockImplementation(() => {
    throw new Error("no level");
  });
  renderAt("/compendium/classes/pack/Forge/blank");
  await heading("Blank");
  expect(await screen.findByText("The level table could not load. Reload the page to try again.", {}, { timeout: 20_000 })).toBeTruthy();
  expect(screen.getByText("The pack gives no text for this class.")).toBeTruthy();
  expect(screen.queryByRole("table")).toBeNull();
  expect(parts()).toEqual(["Level table"]);
  expect(screen.queryByText("Making the level table")).toBeNull();
}, 30_000);

test("the level table of the engine has a column for a feature whose uses change between the levels", () => {
  const steps = classEntrySteps({ engine: engine(), content: { homebrew: undefined } }, "barbarian", []);
  let step = steps.next();
  while (!step.done) step = steps.next();
  const { proficiencies, table } = step.value;
  expect(proficiencies.map((fact) => fact.label)).toEqual(["Saving throws", "Armor and weapons", "Skills"]);
  expect(table?.columns).toEqual(["Level", "Proficiency bonus", "Features", "Rage"]);
  expect(table?.rows.map((row) => row[3]).join(" ")).toBe("2 2 3 3 3 4 4 4 4 4 4 5 5 5 5 5 6 6 6 6");
});

test("the subclass entries: an SRD subclass from the file of its class, and a pack subclass with its features by level and its spells", async () => {
  renderAt("/compendium/subclasses/srd/life-domain");
  await heading("Life Domain");
  expect(href("Cleric")).toBe("/compendium/classes/srd/cleric");
  // The source row names the class before the source, as a link (ORC-414).
  const sourceRow = screen.getByText("Source").closest("p")!;
  expect(sourceRow.textContent).toBe("ClassClericSourceSRD");
  expect(within(sourceRow).getByRole("link", { name: "Cleric" }).getAttribute("href")).toBe("/compendium/classes/srd/cleric");
  expect(await screen.findByText(/The Life domain focuses on/)).toBeTruthy();
  expect(features().slice(0, 2)).toEqual(["Bonus Proficiency, Level 1", "Disciple of Life, Level 1"]);
  cleanup();

  renderAt("/compendium/subclasses/pack/Forge/anvil-domain");
  await heading("Anvil Domain");
  expect(href("Cleric")).toBe("/compendium/classes/srd/cleric");
  expect(screen.getByText("Clerics of the anvil.")).toBeTruthy();
  expect(features()).toEqual(["Forge Bond, Level 1", "Hammer Blessing, Level 6"]);
  expect(parts()).toEqual(["Features", "Spells"]);
  // One row for each level of the class that gives spells, with commas between the spells of a row (ORC-421). A
  // spell level below 1 is in the first row.
  expect(tableRows("Spells by level")).toEqual(["Level|Spells", "1st|Light, Shield, no-such-spell", "3rd|Aid, Knock"]);
  expect(href("Shield")).toBe("/compendium/spells/srd/shield");
});
