// The detail panel of the Background and Race steps (ORC-347, ORC-348, docs/design/character-builder.md "The list and
// the panel"): the description, the facts, the features or traits, and the subrace table.
import { ABILITY_CHOICE } from "@orc-alchemy/engine/2014/stored";
import { beforeAll, expect, test } from "vitest";
import { optionsOf } from "./character-2014.ts";
import { type Homebrew, loadEngine2014, type StoredMap } from "./engine-2014.ts";
import { backgroundDetail, countWord, raceDetail, subraceDetail } from "./origin-detail.ts";
import { SAGE, SAGE_PACKS } from "./test-backgrounds.ts";
import { ASH_DWARF, ASH_DWARF_PACKS, RACE_PACK, SYLVAR, TAGGED_RACES, TAGGED_SUBRACES } from "./test-races.ts";

beforeAll(() => loadEngine2014());

const background = (key: string, homebrew?: Homebrew) => backgroundDetail(key, optionsOf({ homebrew }))!;
const race = (key: string, homebrew?: Homebrew) => raceDetail(key, optionsOf({ homebrew }))!;
const subrace = (of: string, key: string, homebrew?: Homebrew) => subraceDetail(of, key, optionsOf({ homebrew }));

/** The facts as lines, "Skills: Insight, Religion". */
const facts = (detail: ReturnType<typeof race>) => detail.facts.map(({ label, value }) => `${label}: ${value}`);
const traitNames = (detail: ReturnType<typeof race>) => detail.traits.map(({ name }) => name);
const traitText = (detail: ReturnType<typeof race>, name: string) => detail.traits.find((trait) => trait.name === name)?.text;

/** A pack with one background, one race or subraces. */
const packOf = (type: string, ...items: (object & { "~:key": string })[]): Homebrew => ({
  [RACE_PACK]: { [type]: Object.fromEntries(items.map((item) => [item["~:key"], { ...item, "~:option-pack": RACE_PACK }])) },
});
const packBackground = (item: StoredMap) =>
  background("wanderer", packOf("~:orcpub.dnd.e5/backgrounds", { "~:key": "~:wanderer", ...{ "~:name": "Wanderer", ...item } }));

test("the SRD Acolyte: its description, its skills, two languages of the player's choice, its equipment and its feature", () => {
  const acolyte = background("acolyte");
  expect(acolyte.description).toMatch(/^You have spent your life in the service of a temple to a specific god or pantheon of gods\./);
  expect(acolyte.facts).toEqual([
    { label: "Skills", value: "Insight, Religion" },
    { label: "Languages", value: "Two of your choice" },
    { label: "Equipment", value: "Clothes, common, Pouch, Incense (5), Vestments, Holy Symbol, Prayer Book or Prayer Wheel, 15 gp" },
  ]);
  expect(traitNames(acolyte)).toEqual(["Shelter of the Faithful"]);
  expect(acolyte.traits[0].text).toMatch(/can expect to receive free healing and care at a temple/);
});

test("a pack background: a fixed tool and a tool of the player's choice are one fact", () => {
  expect(SAGE["~:key"]).toBe("~:sage");
  expect(background("sage", SAGE_PACKS)).toEqual({
    description: "You spent years learning the lore of the multiverse.",
    facts: [
      { label: "Skills", value: "Arcana, History" },
      { label: "Languages", value: "One of your choice" },
      { label: "Tools", value: "Thieves' Tools; One artisan's tool of your choice" },
      { label: "Equipment", value: "Ink, Ink pen, 10 gp" },
    ],
    traits: [{ name: "Researcher", text: "You know where to find lore." }],
  });
});

test("a background with no profs, no equipment and no feature has only its description; a choice names its options or its kind", () => {
  expect(packBackground({ "~:help": " Roams. " })).toEqual({ description: "Roams.", facts: [], traits: [] });
  expect(packBackground({ "~:profs": { "~:skill": { "~:sleight-of-hand": true } } }).facts).toEqual([{ label: "Skills", value: "Sleight of Hand" }]);
  const choices = {
    "~:skill-options": { "~:choose": 1, "~:options": { "~:stealth": true, "~:survival": true } },
    "~:tool-options": { "~:gaming-set": 2 },
  };
  expect(packBackground({ "~:profs": choices }).facts).toEqual([
    { label: "Skills", value: "One of Stealth, Survival" },
    { label: "Tools", value: "Two gaming sets of your choice" },
  ]);
  expect(countWord(3)).toBe("Three");
  expect(countWord(12)).toBe("12");
});

test("no content has the option: null", () => {
  const options = optionsOf();
  expect([backgroundDetail("no-such", options), raceDetail("no-such", options), subraceDetail("dwarf", "no-such", options)]).toEqual([null, null, null]);
});

test("the facts of the SRD races: the fixed part, then the choices, with those of the one subrace, which is a fact too", () => {
  expect(facts(race("dwarf"))).toEqual([
    "Ability scores: Constitution +2",
    "Size, speed: Medium, 25 ft.",
    "Languages: Common, Dwarvish",
    "Tools: One of Brewer's Supplies, Mason's Tools, Smith's Tools",
    "Weapons: Battleaxe, Handaxe, Light hammer, Warhammer",
    "Subrace: Hill Dwarf: Wisdom +1",
  ]);
  expect(facts(race("elf"))).toEqual([
    "Ability scores: Dexterity +2",
    "Size, speed: Medium, 30 ft.",
    // The extra language and the weapons are those of High Elf, the one subrace.
    "Languages: Common, Elvish; One of your choice",
    "Skills: Perception",
    "Weapons: Longbow, Longsword, Shortbow, Shortsword",
    // The cantrip choice of High Elf. Its line in the other-steps list has the kind Cantrip too.
    "Cantrip: One of your choice",
    "Subrace: High Elf: Intelligence +1",
  ]);
  expect(facts(race("half-elf"))).toEqual([
    "Ability scores: Charisma +2; +1 to two of your choice",
    "Size, speed: Medium, 30 ft.",
    "Languages: Common, Elvish; One of your choice",
    "Skills: Two of your choice",
  ]);
  expect(facts(race("half-orc")).at(-1)).toBe("Skills: Intimidation");
  expect(facts(race("gnome")).slice(-2)).toEqual(["Tools: Tinker's Tools", "Subrace: Rock Gnome: Constitution +1"]);
  expect(facts(race("dragonborn"))[0]).toBe("Ability scores: Strength +2, Charisma +1");
  expect(facts(race("tiefling"))[0]).toBe("Ability scores: Charisma +2, Intelligence +1");
  // With a pack subrace, the Dwarf has two subraces, and the Human has nine: no Subrace fact.
  expect(race("dwarf", ASH_DWARF_PACKS).facts.map((f) => f.label)).toEqual(["Ability scores", "Size, speed", "Languages", "Tools", "Weapons"]);
  expect(race("human").facts.map((f) => f.label)).not.toContain("Subrace");
});

test("ORC-503: the traits of an SRD race and of its one subrace have the SRD text, in full sentences", () => {
  const elf = race("elf");
  expect(traitNames(elf)).toEqual(["Darkvision", "Keen Senses", "Fey Ancestry", "Trance"]);
  expect(traitText(elf, "Darkvision")).toMatch(/^Accustomed to twilit forests and the night sky/);
  expect(traitText(elf, "Fey Ancestry")).toBe("You have advantage on saving throws against being charmed, and magic can\u2019t put you to sleep.");
  expect(traitText(elf, "Trance")).toMatch(/^Elves don\u2019t need to sleep\. Instead, they meditate deeply/);
  const dwarf = race("dwarf");
  expect(dwarf.description).toBe("Your dwarf character has an assortment of inborn abilities, part and parcel of dwarven nature.");
  // The hit points of the Hill Dwarf are its trait Dwarven Toughness, and the text of Dwarven Resilience names the
  // poison resistance, so no trait of the panel's own has them.
  expect(traitNames(dwarf)).toEqual(["Darkvision", "Dwarven Resilience", "Stonecunning", "Dwarven Toughness"]);
  expect(traitText(dwarf, "Dwarven Resilience")).toBe("You have advantage on saving throws against poison, and you have resistance against poison damage.");
  expect(traitText(dwarf, "Dwarven Toughness")).toBe("Your hit point maximum increases by 1, and it increases by 1 every time you gain a level.");
  const gnome = race("gnome");
  expect(traitNames(gnome)).toEqual(["Darkvision", "Gnome Cunning", "Artificer's Lore", "Tinker"]);
  expect(traitText(gnome, "Gnome Cunning")).toBe("You have advantage on all Intelligence, Wisdom, and Charisma saving throws against magic.");
  expect(traitText(gnome, "Artificer's Lore")).toMatch(/^Whenever you make an Intelligence \(History\) check/);
});

test("Tiefling: the SRD text of Infernal Legacy names each spell and its level, so the panel adds no line of levels", () => {
  const tiefling = race("tiefling");
  expect(traitNames(tiefling)).toEqual(["Darkvision", "Hellish Resistance", "Infernal Legacy"]);
  expect(traitText(tiefling, "Hellish Resistance")).toBe("You have resistance to fire damage.");
  expect(traitText(tiefling, "Infernal Legacy")).toMatch(/^You know the thaumaturgy cantrip\. When you reach 3rd level, you can cast the hellish rebuke spell/);
  expect(traitText(tiefling, "Infernal Legacy")).not.toMatch(/You get Hellish Rebuke at level 3/);
});

test("Dragonborn: the Breath Weapon has a text that needs no ancestry, because the SRD text needs the table of the ancestry", () => {
  expect(race("dragonborn").traits).toEqual([
    {
      name: "Breath Weapon",
      text:
        "Each creature in the area makes a saving throw, DC 8 + your CON modifier + your proficiency bonus. " +
        "It takes 2d6 damage on a failed save, and half on a success. The damage is 3d6 at level 6, 4d6 at level 11 and 5d6 at level 16. " +
        "Your Draconic Ancestry gives the area, the saving throw and the damage type. " +
        "The Breath Weapon takes an action. You can use it again after a short or long rest.",
    },
    { name: "Damage Resistance", text: "You have resistance to the damage type associated with your draconic ancestry." },
  ]);
});

test("a pack race with an ability score choice: the facts name the choice (ORC-623)", () => {
  const scores = (choice: StoredMap) => facts(race("sylvar", packOf(TAGGED_RACES, { ...SYLVAR, ...{ [ABILITY_CHOICE]: choice } })))[0];
  expect(scores({ "~:points": 1 })).toBe("Ability scores: Wisdom +2, Dexterity +1; +1 to one of your choice");
  expect(scores({ "~:points": 3, "~:each": 2 })).toBe("Ability scores: Wisdom +2, Dexterity +1; +2 and +1, or three +1, of your choice");
  expect(scores({ "~:points": 5, "~:each": 3 })).toBe("Ability scores: Wisdom +2, Dexterity +1; 5 points of your choice, up to +3 on one ability");
});

test("a pack subrace with an ability score choice: its row and its facts name the choice (ORC-623)", () => {
  const packs = packOf(TAGGED_SUBRACES, { ...ASH_DWARF, ...{ "~:abilities": {}, [ABILITY_CHOICE]: { "~:points": 2 } } });
  const row = race("dwarf", packs).subraces?.find(({ key }) => key === "ash-dwarf");
  expect(row?.abilities).toEqual(["+1 to two of your choice"]);
  expect(facts(subrace("dwarf", "ash-dwarf", packs)!)[0]).toBe("Ability scores: +1 to two of your choice");
});

test("a pack race: the languages of its set show in the order of the alphabet, and each trait has its text", () => {
  expect(race("sylvar", packOf(TAGGED_RACES, SYLVAR))).toEqual({
    description: "Tall wood folk who move without a sound.",
    facts: [
      { label: "Ability scores", value: "Wisdom +2, Dexterity +1" },
      { label: "Size, speed", value: "Medium, 35 ft." },
      { label: "Languages", value: "Common, Sylvan" },
      { label: "Weapons", value: "Longbow" },
    ],
    traits: [
      { name: "Darkvision", text: "You see in dim light within 60 feet as in bright light." },
      { name: "Leafstep", text: "You step from one tree to another." },
    ],
  });
});

test("a pack race: a resistance, hit points and spells that no trait names get a trait, and a skill is a fact", () => {
  const sylvar = {
    ...SYLVAR,
    "~:props": {
      "~:weapon-prof": { "~:longbow": true },
      "~:damage-resistance": { "~:cold": true },
      "~:max-hp-bonus": 1,
      "~:skill-prof": { "~:stealth": true },
    },
    "~:spells": [
      { "~:level": 1, "~:value": { "~:level": 0, "~:ability": "~:orcpub.dnd.e5.character/wis", "~:key": "~:druidcraft" } },
      { "~:level": 3, "~:value": { "~:level": 1, "~:ability": "~:orcpub.dnd.e5.character/wis", "~:key": "~:entangle" } },
    ],
  };
  const detail = race("sylvar", packOf(TAGGED_RACES, sylvar));
  expect(facts(detail).slice(3)).toEqual(["Skills: Stealth", "Weapons: Longbow"]);
  expect(detail.traits.slice(2)).toEqual([
    { name: "Damage Resistance", text: "You have resistance to cold damage." },
    { name: "Hit Points", text: "Your hit point maximum increases by 1 for each of your levels." },
    { name: "Spells", text: "You know Druidcraft. You get Entangle at level 3. Wisdom is the spellcasting ability for these spells." },
  ]);
});

test("a pack race: a trait names a resistance only when it says resist, the hit points only as the hit point maximum, and a spell as a word", () => {
  // As a red Dragonborn that is a pack race: its Breath Weapon names fire damage, but no trait names the resistance.
  const drake = {
    ...SYLVAR,
    "~:key": "~:drake",
    "~:name": "Drake",
    "~:props": { "~:damage-resistance": { "~:fire": true }, "~:max-hp-bonus": 1 },
    "~:spells": [{ "~:level": 1, "~:value": { "~:level": 1, "~:ability": "~:orcpub.dnd.e5.character/int", "~:key": "~:shield" } }],
    "~:traits": [
      { "~:name": "Breath Weapon", "~:description": "Each creature in a 15 ft. cone takes 2d6 fire damage on a failed DEX save." },
      { "~:name": "Relentless", "~:description": "When you drop to 1 hit point, you can stand up again." },
      { "~:name": "Scales", "~:description": "Your scales are shielding you." },
    ],
  };
  const detail = race("drake", packOf(TAGGED_RACES, drake));
  expect(traitNames(detail).slice(0, 4)).toEqual(["Darkvision", "Breath Weapon", "Relentless", "Scales"]);
  expect(detail.traits.slice(4)).toEqual([
    { name: "Damage Resistance", text: "You have resistance to fire damage." },
    { name: "Hit Points", text: "Your hit point maximum increases by 1 for each of your levels." },
    { name: "Spells", text: "You know Shield. Intelligence is the spellcasting ability for these spells." },
  ]);
});

const ASH_SPELLS = [{ "~:level": 3, "~:value": { "~:level": 0, "~:ability": "~:orcpub.dnd.e5.character/cha", "~:key": "~:vicious-mockery" } }];
const ashDwarf = (description: string) => ({ ...ASH_DWARF, "~:traits": [{ "~:name": "Ash Sight", "~:description": description }], "~:spells": ASH_SPELLS });

test("the subrace table (ORC-435): a row for each subrace, with the ability scores and the traits of its record", () => {
  expect(race("dwarf", packOf(TAGGED_SUBRACES, ashDwarf("You see through smoke."))).subraces).toEqual([
    { key: "ash-dwarf", name: "Ash Dwarf", abilities: ["Strength +1"], traits: ["Ash Sight", "Spells: Vicious Mockery"] },
    { key: "hill-dwarf", name: "Hill Dwarf", abilities: ["Wisdom +1"], traits: ["Dwarven Toughness"] },
  ]);
  // A spell that the text of a trait names is not in "Spells".
  expect(race("dwarf", packOf(TAGGED_SUBRACES, ashDwarf("You know the vicious mockery cantrip."))).subraces?.[0].traits).toEqual(["Ash Sight"]);
  // A race with one subrace has no table: the Subrace fact shows it.
  expect(race("dwarf").subraces).toBeUndefined();
  // The SRD Human has nine subraces that give nothing of their own.
  const humans = race("human").subraces!;
  expect(humans).toHaveLength(9);
  expect(humans.every((row) => row.abilities.length === 0 && row.traits.length === 0)).toBe(true);
});

test("the text of a subrace: its description, its facts, and its traits with those that no trait names", () => {
  expect(subrace("dwarf", "hill-dwarf")).toEqual({
    description: "As a hill dwarf, you have keen senses, deep intuition, and remarkable resilience.",
    facts: [{ label: "Ability scores", value: "Wisdom +1" }],
    traits: [{ name: "Dwarven Toughness", text: "Your hit point maximum increases by 1, and it increases by 1 every time you gain a level." }],
  });
  const tough = { ...ashDwarf("You see through smoke."), "~:speed": 30, "~:props": { "~:max-hp-bonus": 2 } };
  const detail = subrace("dwarf", "ash-dwarf", packOf(TAGGED_SUBRACES, tough))!;
  expect(facts(detail)).toEqual(["Ability scores: Strength +1", "Speed: 30 ft."]);
  expect(detail.traits).toEqual([
    { name: "Ash Sight", text: "You see through smoke." },
    { name: "Hit Points", text: "Your hit point maximum increases by 2 for each of your levels." },
    { name: "Spells", text: "You get Vicious Mockery at level 3. Charisma is the spellcasting ability for these spells." },
  ]);
});

test("a subrace is of its race: the subrace of another race with the same name is not shown (ORC-435)", () => {
  const forElf = { ...ASH_DWARF, "~:key": "~:ash-elf", "~:race": "~:elf", "~:traits": [{ "~:name": "Elf Ash", "~:description": "Ash." }] };
  const homebrew = packOf(TAGGED_SUBRACES, ASH_DWARF, forElf);
  expect(race("dwarf", homebrew).subraces?.map(({ key }) => key)).toEqual(["ash-dwarf", "hill-dwarf"]);
  // The engine keys a subrace by its name.
  expect(subrace("elf", "ash-dwarf", homebrew)?.traits).toEqual([{ name: "Elf Ash", text: "Ash." }]);
  expect(subrace("dwarf", "ash-dwarf", homebrew)?.traits).toEqual([]);
  expect(subrace("gnome", "ash-dwarf", homebrew)).toBeNull();
});
