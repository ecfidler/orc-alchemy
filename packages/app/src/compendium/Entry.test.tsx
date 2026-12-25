import "fake-indexeddb/auto";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterAll, afterEach, beforeAll, expect, test, vi } from "vitest";
import { loadEngine2014, type StoredMap } from "../engine/engine-2014.ts";
import { routes } from "../routes/routes.tsx";
import { useHomebrew } from "../state/homebrew.ts";
import { MI, magicItem, subtypes } from "./test-magic-items.ts";

type Rec = StoredMap;
const packItem = (key: string, name: string, more: Rec = {}): Rec => ({ "~:key": `~:${key}`, "~:name": name, "~:option-pack": "x", ...more });
const trait = (name: string, description?: string) => ({ "~:name": name, ...(description && { "~:description": description }) });

beforeAll(async () => {
  await loadEngine2014();
  const { saveItem } = useHomebrew.getState();
  // A pack race with the key of the SRD Dwarf: a character gets it.
  await saveItem(
    "Reef",
    "~:orcpub.dnd.e5/races",
    packItem("dwarf", "Dwarf", {
      "~:help": "Reef dwarves live under the sea.\nThey dive deep.",
      "~:abilities": { "~:orcpub.dnd.e5.character/con": 2 },
      "~:size": "~:medium",
      "~:speed": 25,
      "~:darkvision": 120,
      "~:languages": { "~#set": ["Common", "Aquan"] },
      "~:traits": [trait("Gills", "You breathe water.")],
      "~:spells": [{ "~:value": { "~:key": "~:light", "~:level": 0 } }, { "~:value": { "~:key": "~:no-such-spell" } }],
    }),
  );
  await saveItem(
    "Reef",
    "~:orcpub.dnd.e5/subraces",
    packItem("deep", "Deep Kin", {
      "~:race": "~:dwarf",
      "~:speed": 25,
      "~:darkvision": 60,
      "~:abilities": { "~:orcpub.dnd.e5.character/wis": 1 },
      "~:traits": [trait("Pressure", "You resist the deep.")],
    }),
  );
  // A subrace of the SRD Elf with the darkvision of the Elf.
  await saveItem("Reef", "~:orcpub.dnd.e5/subraces", packItem("night", "Night Elf", { "~:race": "~:elf", "~:darkvision": 60, "~:speed": 35 }));
  await saveItem("Reef", "~:orcpub.dnd.e5/subraces", packItem("odd", "Odd Kin", { "~:race": "~:tinker", "~:speed": 25 }));
  await saveItem(
    "Reef",
    "~:orcpub.dnd.e5/backgrounds",
    packItem("diver", "Diver", {
      "~:help": "You dove for pearls.",
      "~:profs": {
        "~:skill": { "~:athletics": true },
        "~:tool": { "~:navigators-tools": true },
        "~:tool-options": { "~:artisans-tool": 1 },
        "~:language-options": { "~:choose": 1 },
      },
      "~:equipment": { "~:rope-hempen": 1 },
      "~:treasure": { "~:gp": 10 },
      "~:traits": [trait("Pearl Sense", "You find pearls.")],
    }),
  );
  await saveItem("Reef", "~:orcpub.dnd.e5/backgrounds", packItem("blank", "Blank"));
  // A pack feat with the key of the SRD Grappler: a character gets the SRD feat.
  await saveItem(
    "Reef",
    "~:orcpub.dnd.e5/feats",
    packItem("grappler", "Grappler", {
      "~:description": "Hold on tight.",
      "~:prereqs": { "~#set": ["~:orcpub.dnd.e5.character/str"] },
      "~:ability-increases": { "~#set": ["~:orcpub.dnd.e5.character/str", "~:orcpub.dnd.e5.character/dex"] },
      "~:traits": [trait("Pin")],
    }),
  );
});

afterEach(cleanup);

afterAll(async () => {
  await useHomebrew.getState().remove("Reef");
});

function renderAt(path: string) {
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
}
const heading = async (name: string) => expect(await screen.findByRole("heading", { level: 1, name })).toBeTruthy();
/** The facts as "Label: value". */
const facts = () =>
  [...document.querySelectorAll("dl > div")].map((fact) => `${fact.querySelector("dt")?.textContent}: ${fact.querySelector("dd")?.textContent}`);
const parts = () => screen.queryAllByRole("heading", { level: 2 }).map((h) => h.textContent);
const traits = () => screen.queryAllByRole("heading", { level: 3 }).map((h) => h.textContent);
const href = (name: string) => screen.getByRole("link", { name }).getAttribute("href");

test("an SRD race: the frame, the facts from the file, the traits and the subraces of the SRD and of the packs", async () => {
  renderAt("/compendium/races/srd/dwarf");
  await heading("Dwarf");
  expect(href("Back to Races")).toBe("/compendium/races");
  expect(screen.getAllByText("Source")[0].parentElement?.textContent).toBe("SourceSRD");
  expect(screen.queryByRole("link", { name: "Edit" })).toBeNull();
  // The pack race with the key wins, so the SRD entry names it.
  expect(await screen.findByText(/Dwarven Resilience/)).toBeTruthy();
  expect(screen.getByText(/Characters get the/).textContent).toBe("Characters get the Dwarf of Reef in place of this one.");
  expect(href("Dwarf of Reef")).toBe("/compendium/races/pack/Reef/dwarf");
  expect(facts().map((fact) => fact.split(":")[0])).toEqual(["Ability scores", "Size", "Speed", "Darkvision", "Languages"]);
  expect(facts()[0]).toBe("Ability scores: Your Constitution score increases by 2.");
  expect(parts()).toEqual(["Traits", "Subraces"]);
  expect(traits()).toContain("Stonecunning");
  const rows = within(screen.getByRole("table", { name: "Subraces" }))
    .getAllByRole("row")
    .map((row) => [...row.querySelectorAll("th, td")].map((cell) => cell.textContent).join("|"));
  expect(rows).toEqual(["Name|Ability scores|Traits|Source", "Hill Dwarf|Wis +1|Dwarven Toughness|SRD", "Deep Kin|Wis +1|Pressure|Reef"]);
  expect(href("Deep Kin")).toBe("/compendium/subraces/pack/Reef/deep-kin");
});

test("an SRD subrace: its race as a link, the facts that differ, and its traits", async () => {
  renderAt("/compendium/subraces/srd/hill-dwarf");
  await heading("Hill Dwarf");
  expect(href("Back to Races")).toBe("/compendium/races");
  expect(await screen.findByText(/Dwarven Toughness/)).toBeTruthy();
  // The link opens the race that a character gets for the key.
  expect(facts()).toEqual(["Race: Dwarf", "Ability scores: Your Wisdom score increases by 1."]);
  expect(href("Dwarf")).toBe("/compendium/races/pack/Reef/dwarf");
  expect(parts()).toEqual(["Traits"]);
});

test("a pack race over an SRD race: the text of the record, its facts, its traits, its spells, and the Edit button", async () => {
  renderAt("/compendium/races/pack/Reef/dwarf");
  await heading("Dwarf");
  expect(await screen.findByText("Reef dwarves live under the sea.")).toBeTruthy();
  expect(screen.getByText("They dive deep.").tagName).toBe("P");
  expect(screen.getAllByText("Source")[0].parentElement?.textContent).toBe("SourceReef");
  expect(href("Edit")).toBe("/content/edit/race/Reef/dwarf");
  expect(screen.queryByText(/Characters get the/)).toBeNull();
  expect(facts()).toEqual(["Ability scores: Con +2", "Size: Medium", "Speed: 25 ft.", "Darkvision: 120 ft.", "Languages: Common, Aquan"]);
  expect(parts()).toEqual(["Traits", "Subraces", "Spells"]);
  expect(traits()).toEqual(["Gills"]);
  // A spell that the Compendium has is a link; a key with no item is plain text.
  const spells = within(screen.getByRole("heading", { level: 2, name: "Spells" }).closest("section")!).getAllByRole("listitem");
  expect(spells.map((li) => [li.textContent, li.querySelector("a")?.getAttribute("href")])).toEqual([
    ["Light", "/compendium/spells/srd/light"],
    ["no-such-spell", undefined],
  ]);
});

test("a pack subrace whose race is not in the Compendium shows the key as plain text, with no text line for a pack with no text", async () => {
  renderAt("/compendium/subraces/pack/Reef/odd-kin");
  await heading("Odd Kin");
  // With no race to compare, each fact of the subrace shows. The facts wait for the file of the SRD races, which can
  // load after the heading on a slow machine (ORC-407: a CI run failed here).
  await waitFor(() => expect(facts()).toEqual(["Race: tinker", "Speed: 25 ft."]));
  expect(screen.queryByRole("link", { name: "tinker" })).toBeNull();
  expect(screen.getByText("The pack gives no text for this subrace.")).toBeTruthy();
  expect(href("Edit")).toBe("/content/edit/subrace/Reef/odd");
});

test("a pack subrace shows only the facts that differ from the race that a character gets", async () => {
  renderAt("/compendium/subraces/pack/Reef/deep-kin");
  await heading("Deep Kin");
  // The pack Dwarf has a speed of 25 ft. and darkvision of 120 ft.
  expect(await screen.findByText("Pressure")).toBeTruthy();
  expect(facts()).toEqual(["Race: Dwarf", "Ability scores: Wis +1", "Darkvision: 60 ft."]);
  cleanup();
  // The SRD Elf has darkvision of 60 ft. and a speed of 30 ft. in the index.
  renderAt("/compendium/subraces/pack/Reef/night-elf");
  await heading("Night Elf");
  expect(await screen.findByText("Race")).toBeTruthy();
  expect(facts()).toEqual(["Race: Elf", "Speed: 35 ft."]);
});

test("the SRD background: the facts of the file with no Tools line, the feature and the suggested characteristics", async () => {
  renderAt("/compendium/backgrounds/srd/acolyte");
  await heading("Acolyte");
  expect(href("Back to Backgrounds")).toBe("/compendium/backgrounds");
  expect(await screen.findByText(/Shelter of the Faithful/)).toBeTruthy();
  expect(facts().map((fact) => fact.split(":")[0])).toEqual(["Skills", "Languages", "Equipment"]);
  expect(parts()).toEqual(["Feature", "Suggested Characteristics"]);
  expect(traits()).toEqual(["Shelter of the Faithful"]);
  expect(screen.getByRole("table", { name: "d8, Personality Trait" })).toBeTruthy();
  // The marked link of the file opens the class entry.
  expect(href("cleric")).toBe("/compendium/classes/srd/cleric");
  // The equipment opens the gear entries (ORC-566).
  expect(href("vestments")).toBe("/compendium/gear/srd/vestements");
  expect(href("common clothes")).toBe("/compendium/gear/srd/clothes-common");
  expect(document.body.textContent).not.toContain("[[");
});

test("the entries of a weapon, an armor and a pack of gear: the item view, with links in the contents and the text (ORC-566)", async () => {
  renderAt("/compendium/weapons/srd/dagger");
  await heading("Dagger");
  expect(href("Back to Weapons")).toBe("/compendium/weapons");
  expect(await screen.findByText("Simple melee weapon")).toBeTruthy();
  expect(facts()).toEqual(["Damage: 1d4 piercing", "Properties: Finesse, Light, Thrown (range 20/60)", "Weight: 1 lb.", "Cost: 2 gp"]);
  expect(parts()).toEqual(["Properties"]);
  cleanup();
  renderAt("/compendium/armor/srd/scale-mail");
  await heading("Scale mail");
  expect(href("Back to Armor")).toBe("/compendium/armor");
  expect(await screen.findByText("Medium armor")).toBeTruthy();
  cleanup();
  renderAt("/compendium/gear/srd/explorers-pack");
  await heading("Explorer's Pack");
  expect(href("Back to Gear")).toBe("/compendium/gear");
  await screen.findByText("Equipment pack");
  expect(href("Torch × 10")).toBe("/compendium/gear/srd/torch");
  cleanup();
  renderAt("/compendium/gear/srd/lantern-hooded");
  await heading("Lantern, hooded");
  expect((await screen.findByRole("link", { name: "oil" })).getAttribute("href")).toBe("/compendium/gear/srd/oil");
});

test("the entry of an SRD magic item: one name, with each base item and no weight that is not that of each base (ORC-567)", async () => {
  renderAt("/compendium/magic-items/srd/weapon-1");
  await heading("Weapon, +1");
  expect(href("Back to Magic items")).toBe("/compendium/magic-items");
  expect(await screen.findByText("Weapon, uncommon")).toBeTruthy();
  const [bases, ...others] = facts();
  expect(others).toEqual([]);
  // Each SRD weapon, and no firearm.
  expect(bases).toMatch(/^Base items: Crossbow, light; Dart; /);
  expect(bases!.split("; ")).toHaveLength(37);
  expect(bases).toContain("Longsword");
  expect(bases).not.toMatch(/firearm/i);
  expect(screen.getByText(/^You have a \+1 bonus|\+1 bonus to attack/i)).toBeTruthy();
  expect(screen.queryByRole("link", { name: "Edit" })).toBeNull();
  cleanup();
  renderAt("/compendium/magic-items/srd/bag-of-holding");
  await heading("Bag of Holding");
  expect(await screen.findByText("Wondrous item, uncommon")).toBeTruthy();
});

test("the entry of a homebrew magic item: its record, the line about the SRD item with its name, and the Edit button (ORC-567)", async () => {
  await useHomebrew.getState().loadMagicItems([
    magicItem("Flame Tongue", "weapon", {
      [`${MI}rarity`]: "~:rare",
      ...subtypes("longsword", "greatsword"),
      [`${MI}magical-attack-bonus`]: 1,
      [`${MI}magical-damage-bonus`]: 2,
      [`${MI}description`]: "It burns blue.",
    }),
  ]);
  const router = createMemoryRouter(routes, { initialEntries: ["/compendium/magic-items/homebrew/flame-tongue"] });
  render(<RouterProvider router={router} />);
  await heading("Flame Tongue");
  expect(await screen.findByText("Weapon, rare")).toBeTruthy();
  expect(facts()).toEqual(["Base items: Greatsword, Longsword", "Magical attack bonus: +1", "Magical damage bonus: +2"]);
  expect(screen.getByText("It burns blue.")).toBeTruthy();
  expect(screen.getByText(/^Characters get the/).textContent).toBe("Characters get the Flame Tongue of the SRD in place of this one.");
  // The two entries are one page of the router: the SRD entry shows the SRD record.
  fireEvent.click(screen.getByRole("link", { name: "Flame Tongue of the SRD" }));
  expect(await screen.findByText("Weapon, rare (requires attunement)")).toBeTruthy();
  expect(screen.queryByText("It burns blue.")).toBeNull();
  expect(screen.queryByText(/^Characters get the/)).toBeNull();
  await act(() => router.navigate(-1));
  await waitFor(() => expect(href("Edit")).toBe("/content/edit/magicItem/flame-tongue"));

  // Cancel returns to the entry. Save after a rename opens the entry of the new key.
  fireEvent.click(screen.getByRole("link", { name: "Edit" }));
  await heading("Edit magic item: Flame Tongue");
  expect(href("Back to the entry")).toBe("/compendium/magic-items/homebrew/flame-tongue");
  fireEvent.click(screen.getByRole("link", { name: "Cancel" }));
  await heading("Flame Tongue");
  fireEvent.click(await screen.findByRole("link", { name: "Edit" }));
  await heading("Edit magic item: Flame Tongue");
  fireEvent.change(screen.getByRole("textbox", { name: "Name" }), { target: { value: "Blue Tongue" } });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await heading("Blue Tongue");
  expect(router.state.location.pathname).toBe("/compendium/magic-items/homebrew/blue-tongue");
  expect(await screen.findByText("Saved Blue Tongue.")).toBeTruthy();
  await act(() => useHomebrew.getState().removeMagicItem("blue-tongue"));
});

test("the line about the SRD item compares the engine options: a Longsword +1 names the entry of Weapon, +1, and a Flame Tongue with a base of its own has no line (ORC-567)", async () => {
  await useHomebrew
    .getState()
    .loadMagicItems([magicItem("Longsword +1", "weapon", subtypes("longsword")), magicItem("Flame Tongue", "weapon", subtypes("dagger"))]);
  renderAt("/compendium/magic-items/homebrew/longsword-1");
  await heading("Longsword +1");
  expect(screen.getByText(/^Characters get the/).textContent).toBe("Characters get the Weapon, +1 of the SRD in place of this one.");
  expect(href("Weapon, +1 of the SRD")).toBe("/compendium/magic-items/srd/weapon-1");
  cleanup();
  renderAt("/compendium/magic-items/homebrew/flame-tongue");
  await heading("Flame Tongue");
  expect(screen.queryByText(/^Characters get the/)).toBeNull();
  for (const key of ["longsword-1", "flame-tongue"]) await act(() => useHomebrew.getState().removeMagicItem(key));
});

test("a pack background, and a pack item with only a name", async () => {
  renderAt("/compendium/backgrounds/pack/Reef/diver");
  await heading("Diver");
  expect(screen.getByText("You dove for pearls.")).toBeTruthy();
  expect(facts()).toEqual([
    "Skills: Athletics",
    "Tools: Navigator's Tools, 1 artisan's tool of your choice",
    "Languages: 1 of your choice",
    "Equipment: Rope, hempen, 10 gp",
  ]);
  expect(parts()).toEqual(["Feature"]);
  expect(traits()).toEqual(["Pearl Sense"]);
  cleanup();
  renderAt("/compendium/backgrounds/pack/Reef/blank");
  await heading("Blank");
  expect(screen.getByText("The pack gives no text for this background.")).toBeTruthy();
  expect(facts()).toEqual([]);
  expect(parts()).toEqual([]);
  expect(href("Edit")).toBe("/content/edit/background/Reef/blank");
});

test("the SRD feat and a pack feat with its key: the line about the other source is on the SRD entry", async () => {
  renderAt("/compendium/feats/srd/grappler");
  await heading("Grappler");
  expect(href("Back to Feats")).toBe("/compendium/feats");
  expect(await screen.findByText(/You have advantage on attack rolls/)).toBeTruthy();
  expect(facts()).toEqual(["Prerequisite: Strength 13 or higher"]);
  expect(screen.getByText(/Characters get the/).textContent).toBe("Characters get the Grappler of Reef in place of this one.");
  expect(href("Grappler of Reef")).toBe("/compendium/feats/pack/Reef/grappler");
  cleanup();
  renderAt("/compendium/feats/pack/Reef/grappler");
  await heading("Grappler");
  expect(screen.queryByText(/Characters get the/)).toBeNull();
  expect(screen.getByText("Hold on tight.")).toBeTruthy();
  expect(facts()).toEqual(["Prerequisite: Strength 13 or higher", "Ability score increase: +1 to Strength or Dexterity"]);
  // A feature with no text has its name only, and the feat has text, so there is no line about it.
  expect(traits()).toEqual(["Pin"]);
  expect(screen.queryByText(/The pack gives no text/)).toBeNull();
});

test("an SRD invocation: the prerequisite and the text with their links, and the link to the Warlock", async () => {
  renderAt("/compendium/invocations/srd/chains-of-carceri");
  await heading("Chains of Carceri");
  expect(href("Back to Eldritch invocations")).toBe("/compendium/invocations");
  expect(await screen.findByText(/targeting a celestial, fiend, or elemental/)).toBeTruthy();
  expect(facts()).toEqual(["Prerequisite: 15th level, Pact of the Chain feature", "Class: Warlock"]);
  expect(href("Pact of the Chain")).toBe("/compendium/classes/srd/warlock#pact-boon");
  expect(href("hold monster")).toBe("/compendium/spells/srd/hold-monster");
  expect(href("Warlock")).toBe("/compendium/classes/srd/warlock");
  cleanup();
  // An invocation with no prerequisite has no line for it.
  renderAt("/compendium/invocations/srd/devils-sight");
  expect(await screen.findByText(/You can see normally in darkness/)).toBeTruthy();
  expect(facts()).toEqual(["Class: Warlock"]);
});

test("a pack invocation: the name and the text, and the link to the Warlock opens a pack class with the key warlock", async () => {
  await useHomebrew
    .getState()
    .saveItem("Reef", "~:orcpub.dnd.e5/invocations", packItem("tide-stored", "Tide Sense", { "~:description": "You feel the tide." }));
  // The engine keys a pack invocation by its name.
  renderAt("/compendium/invocations/pack/Reef/tide-sense");
  await heading("Tide Sense");
  expect(screen.getByText("You feel the tide.")).toBeTruthy();
  expect(facts()).toEqual(["Class: Warlock"]);
  expect(href("Warlock")).toBe("/compendium/classes/srd/warlock");
  await act(() => useHomebrew.getState().saveItem("Reef", "~:orcpub.dnd.e5/classes", packItem("warlock", "Warlock")));
  await waitFor(() => expect(href("Warlock")).toBe("/compendium/classes/pack/Reef/warlock"));
  await act(() => useHomebrew.getState().removeItem("Reef", "~:orcpub.dnd.e5/classes", "~:warlock"));
});

test("SRD spells: the level line, the facts, the text and the classes as links; a ritual and a cantrip (ORC-399)", async () => {
  renderAt("/compendium/spells/srd/fireball");
  await heading("Fireball");
  expect(href("Back to Spells")).toBe("/compendium/spells");
  expect(screen.getByText("3rd-level evocation")).toBeTruthy();
  expect(facts()).toEqual([
    "Casting time: 1 action",
    "Range: 150 feet",
    "Duration: Instantaneous",
    "Components: V, S, M (a tiny ball of bat guano and sulfur)",
  ]);
  expect(screen.getByText(/A bright streak flashes from your pointing finger/)).toBeTruthy();
  expect(screen.getByText("At Higher Levels.")).toBeTruthy();
  expect(parts()).toEqual(["Classes"]);
  expect(href("Sorcerer")).toBe("/compendium/classes/srd/sorcerer");
  expect(href("Wizard")).toBe("/compendium/classes/srd/wizard");
  cleanup();
  renderAt("/compendium/spells/srd/alarm");
  await heading("Alarm");
  expect(screen.getByText("1st-level abjuration (ritual)")).toBeTruthy();
  cleanup();
  renderAt("/compendium/spells/srd/fire-bolt");
  await heading("Fire Bolt");
  expect(screen.getByText("Evocation cantrip")).toBeTruthy();
});

test("pack spells: one with only a name, a level and a school; one on the list of a pack class; and a class link to an item that is not there (ORC-399)", async () => {
  const { saveItem, removeItem } = useHomebrew.getState();
  await saveItem("Reef", "~:orcpub.dnd.e5/spells", packItem("brine", "Brine Bolt", { "~:level": 2, "~:school": "~:evocation" }));
  await saveItem(
    "Reef",
    "~:orcpub.dnd.e5/spells",
    packItem("tide", "Tide Call", {
      "~:level": 1,
      "~:school": "~:conjuration",
      "~:description": "The sea comes.",
      "~:spell-lists": { "~:wizard": true, "~:no-class": true },
    }),
  );
  await saveItem(
    "Reef",
    "~:orcpub.dnd.e5/classes",
    packItem("tidecaller", "Tidecaller", { "~:spellcasting": { "~:spell-list": { "~i1": { "~#set": ["~:tide"] } } } }),
  );
  renderAt("/compendium/spells/pack/Reef/brine");
  await heading("Brine Bolt");
  expect(screen.getByText("2nd-level evocation")).toBeTruthy();
  expect(facts()).toEqual([]);
  expect(screen.getByText("The pack gives no text for this spell.")).toBeTruthy();
  expect(parts()).toEqual([]);
  expect(href("Edit")).toBe("/content/edit/spell/Reef/brine");
  cleanup();
  renderAt("/compendium/spells/pack/Reef/tide");
  await heading("Tide Call");
  expect(screen.getByText("The sea comes.")).toBeTruthy();
  expect(screen.getByRole("heading", { level: 2, name: "Classes" }).nextElementSibling?.textContent).toBe("Wizard, no-class, Tidecaller");
  expect(href("Wizard")).toBe("/compendium/classes/srd/wizard");
  expect(href("Tidecaller")).toBe("/compendium/classes/pack/Reef/tidecaller");
  expect(screen.queryByRole("link", { name: "no-class" })).toBeNull();
  await act(async () => {
    await removeItem("Reef", "~:orcpub.dnd.e5/classes", "~:tidecaller");
    await removeItem("Reef", "~:orcpub.dnd.e5/spells", "~:tide");
    await removeItem("Reef", "~:orcpub.dnd.e5/spells", "~:brine");
  });
});

test("two items of one pack with one engine key are two rows with their own React keys, and both open the last item", async () => {
  const errors = vi.spyOn(console, "error");
  await useHomebrew.getState().saveItem("Reef", "~:orcpub.dnd.e5/backgrounds", packItem("sage", "Sage"));
  await useHomebrew.getState().saveItem("Reef", "~:orcpub.dnd.e5/backgrounds", packItem("sage-2", "Sage", { "~:help": "The second sage." }));
  renderAt("/compendium/backgrounds?q=sage");
  const links = await screen.findAllByRole("link", { name: "Sage" });
  expect(links.map((a) => a.getAttribute("href"))).toEqual(["/compendium/backgrounds/pack/Reef/sage", "/compendium/backgrounds/pack/Reef/sage"]);
  expect(errors.mock.calls.flat().join(" ")).not.toMatch(/same key/);
  errors.mockRestore();
  cleanup();
  renderAt("/compendium/backgrounds/pack/Reef/sage");
  expect(await screen.findByText("The second sage.")).toBeTruthy();
  expect(href("Edit")).toBe("/content/edit/background/Reef/sage-2");
});

test("the form of the Edit button returns to the entry: Cancel, Save, a Save that changes the key, and a pact boon (ORC-400)", async () => {
  // A background has the key of its name, so a new name gives a new address.
  await useHomebrew.getState().saveItem("Reef", "~:orcpub.dnd.e5/backgrounds", packItem("wanderer", "Wanderer"));
  const router = createMemoryRouter(routes, { initialEntries: ["/compendium/backgrounds/pack/Reef/wanderer"] });
  render(<RouterProvider router={router} />);
  const path = () => router.state.location.pathname;
  const edit = async () => {
    fireEvent.click(await screen.findByRole("link", { name: "Edit" }));
    return screen.findByRole("form", { name: "Edit background" });
  };
  await edit();
  fireEvent.click(screen.getByRole("link", { name: "Cancel" }));
  await heading("Wanderer");
  expect(path()).toBe("/compendium/backgrounds/pack/Reef/wanderer");
  await edit();
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await heading("Wanderer");
  expect(path()).toBe("/compendium/backgrounds/pack/Reef/wanderer");
  await edit();
  fireEvent.change(screen.getByRole("textbox", { name: "Name" }), { target: { value: "Far Wanderer" } });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await heading("Far Wanderer");
  expect(path()).toBe("/compendium/backgrounds/pack/Reef/far-wanderer");
  cleanup();

  // A pact boon has no entry: its form returns to the Pact Boon feature of the Warlock entry. The entry scrolls to it, and
  // jsdom has no scrollIntoView.
  const scrolled = vi.fn();
  Element.prototype.scrollIntoView = scrolled;
  try {
    await useHomebrew.getState().saveItem("Reef", "~:orcpub.dnd.e5/boons", packItem("pact-of-the-tide", "Pact of the Tide"));
    const warlock = createMemoryRouter(routes, { initialEntries: ["/compendium/classes/srd/warlock"] });
    render(<RouterProvider router={warlock} />);
    const place = () => warlock.state.location.pathname + warlock.state.location.hash;
    const boonEdit = async () => {
      await screen.findByText("Pact of the Tide.");
      fireEvent.click(within(document.getElementById("pact-boon")!.closest("section")!).getByRole("link", { name: "Edit" }));
      return screen.findByRole("form", { name: "Edit pact boon" });
    };
    await boonEdit();
    fireEvent.click(screen.getByRole("link", { name: "Cancel" }));
    await heading("Warlock");
    expect(place()).toBe("/compendium/classes/srd/warlock#pact-boon");
    await boonEdit();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await heading("Warlock");
    expect(place()).toBe("/compendium/classes/srd/warlock#pact-boon");
    await waitFor(() => expect(scrolled).toHaveBeenCalled());
  } finally {
    delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
  }
});
