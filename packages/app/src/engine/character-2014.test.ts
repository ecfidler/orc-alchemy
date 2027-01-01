// Tests of the character of the app (character-2014.ts, ORC-543): the content that goes to the engine, the one build of a
// change, and the play state that an action stores.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, test } from "vitest";
import { type Character2014, characterOf, currentId, evaluationOf, optionsOf, type PlayedEntity, playToStore } from "./character-2014.ts";
import { characterContent, newCopy } from "./custom.ts";
import { type Content, engine2014, type Homebrew, loadEngine2014, type PlayForm, type PlayState, type StoredMap } from "./engine-2014.ts";
import { buildCharacter, fromStrict, strictCharacter, strictEntity, withOldValues } from "./test-characters.ts";
import { withPlay } from "./test-play.ts";

const fixtures = join(import.meta.dirname, "../../../../fixtures");
const text = (file: string) => readFileSync(join(fixtures, file), "utf8");
const NO_PACKS: Content = { homebrew: undefined };

beforeAll(() => loadEngine2014());

/** The packs and the custom magic items that a fixture names. */
function contentOf(file: string): Content {
  const meta = JSON.parse(text(file.replace(".strict.json", ".meta.json")));
  let homebrew: Homebrew | undefined;
  for (const pack of meta.orcbrew ?? []) {
    homebrew = engine2014().parseOrcbrew(text(`orcbrew/${pack}`), { name: pack.replace(".orcbrew", ""), existing: homebrew }).data!;
  }
  return { homebrew, ...(meta.magicItems && { magicItems: engine2014().readServerEdn(text(`magic-items/${meta.magicItems}`)) as StoredMap[] }) };
}

/** A play state with each part set, within the limits of the character. */
function usedPlay({ built, play }: Character2014): PlayState {
  const counts = engine2014().playCounts({ rules: "2014", built });
  const regular = built.spellSlots.flatMap((count, i) => (count > 0 ? [[i + 1, count]] : []));
  return {
    ...play,
    currentHp: Math.max(0, Math.floor(built.maxHitPoints / 2) - 1),
    tempHp: 7,
    deathSaves: { successes: 1, failures: 2 },
    hitDiceSpent: Object.fromEntries(Object.keys(built.hitPointDice).map((die) => [die, 1])),
    spent: Object.fromEntries(counts.flatMap(({ id, amount }) => (amount > 0 ? [[id, amount]] : []))),
    slotsSpent: { regular: Object.fromEntries(regular), pact: built.pactSlots?.count ?? 0 },
    concentration: "bless",
    conditions: ["blinded", "prone"],
    exhaustion: 2,
    inspiration: true,
  };
}

describe("the play state that playToStore gives is the play state that characterOf reads", () => {
  const files = ["characters", "legacy"].flatMap((dir) =>
    readdirSync(join(fixtures, dir)).flatMap((file) => (file.endsWith(".strict.json") ? [`${dir}/${file}`] : [])),
  );
  test.each(files)("%s", (file) => {
    const content = contentOf(file);
    const { entity, play: stored } = fromStrict(JSON.parse(text(file)), content);
    const before = JSON.stringify({ entity, stored });
    const character = characterOf({ entity, play: stored }, content);
    const play = usedPlay(character);
    // As the record keeps it.
    const written: PlayedEntity = JSON.parse(JSON.stringify({ entity, play: playToStore(play, character) }));
    const read = characterOf(written, content);
    expect(read.play).toEqual(play);
    expect(read.built).toEqual(character.built);
    // Back to a character that has used nothing, and to full hit points.
    const rested: PlayState = { ...play, currentHp: read.built.maxHitPoints, spent: {}, slotsSpent: { regular: {}, pact: 0 }, hitDiceSpent: {}, exhaustion: 0 };
    const back = playToStore(rested, read);
    expect(characterOf({ entity, play: back }, content).play).toEqual(rested);
    // With a missing race or feat, the maximum is not known, and full hit points are a number. With no class there is no maximum to write.
    expect(back.currentHp).toBe(read.hasLimits || read.built.maxHitPoints === 0 ? null : read.built.maxHitPoints);
    // No write changes the character that it starts from.
    expect(JSON.stringify({ entity, stored })).toBe(before);
  });
});

test("playToStore changes only the parts that the action changed", () => {
  const character = characterOf(strictCharacter("fighter-20"));
  expect(playToStore({ ...character.play }, character)).toEqual(character.storedPlay);
  expect(playToStore({ ...character.play, tempHp: 4 }, character)).toEqual({ ...character.storedPlay, tempHp: 4 });
});

test("full hit points have no number, and the maximum that exhaustion halves has one", () => {
  const fighter = strictCharacter("fighter-20");
  const character = characterOf(fighter);
  const { maxHitPoints } = character.built;
  const hurt = { ...fighter, play: playToStore({ ...character.play, currentHp: 10 }, character) };
  expect(hurt.play.currentHp).toBe(10);
  expect(playToStore({ ...character.play, currentHp: maxHitPoints }, characterOf(hurt)).currentHp).toBeNull();
  const half = Math.floor(maxHitPoints / 2);
  const tired = { ...fighter, play: playToStore({ ...character.play, currentHp: half, exhaustion: 4 }, character) };
  expect(tired.play).toMatchObject({ currentHp: half, exhaustion: 4 });
  const read = characterOf(tired);
  expect(playToStore({ ...read.play, exhaustion: 3 }, read).currentHp).toBe(half);
});

describe("one change evaluates one time", () => {
  test("the same entity and content give the same build, also with another play state", () => {
    const wizard = strictCharacter("wizard-5");
    const build = evaluationOf(wizard.entity, NO_PACKS);
    expect(evaluationOf(wizard.entity, NO_PACKS)).toBe(build);
    expect(characterOf(withPlay(wizard, { currentHp: 3 }), NO_PACKS).built).toBe(build.built);
    expect(evaluationOf(wizard.entity, { homebrew: undefined })).not.toBe(build);
  });

  test("a change of the notes or of the closed entries builds nothing, and a change of the name or a choice does", () => {
    const { entity } = strictCharacter("wizard-5");
    const { built } = evaluationOf(entity, NO_PACKS);
    const { setValue, select } = engine2014();
    const noted = setValue(setValue(entity, "details", { notes: "Owes the guild" }), "other", { closed: [] });
    expect(evaluationOf(noted, NO_PACKS)).toMatchObject({ entity: noted, built });
    expect(evaluationOf(noted, NO_PACKS).built).toBe(built);
    expect(evaluationOf(setValue(noted, "name", "Vex"), NO_PACKS).built.name).toBe("Vex");
    expect(evaluationOf(setValue(entity, "preparedSpells", {}), NO_PACKS).built).not.toBe(built);
    expect(evaluationOf(select(entity, ["race"], "human", optionsOf()), NO_PACKS).built.race).toBe("human");
  });
});

test("the custom content of the character goes to the engine apart from the packs", () => {
  const item = { ...newCopy(NO_PACKS, "orcpub.dnd.e5/races", "dwarf", "Dwarf"), "~:key": "~:dwarf-custom" };
  const content = characterContent(NO_PACKS, { "~:orcpub.dnd.e5/races": { "~:dwarf-custom": item } });
  expect(content.homebrew).toBeUndefined();
  expect(optionsOf(content)).toMatchObject({ packs: [], characterCustom: { plugin: content.custom } });
  expect(optionsOf(content)).toBe(optionsOf(content));
  const entity = engine2014().select(engine2014().emptyCharacter(), ["race"], "dwarf-custom", optionsOf(content));
  const { unresolved, built } = evaluationOf(entity, content);
  expect(unresolved).toEqual([]);
  expect([built.race, built.speed]).toEqual(["dwarf-custom", 25]);
  // Without its content, the race does not resolve.
  expect(evaluationOf(entity).unresolved.map(({ key }) => key)).toEqual(["dwarf-custom"]);
});

test("currentId gives the engine id of an id of an older record, and leaves another id as it is", () => {
  const fighter = characterOf(strictCharacter("fighter-20"));
  const warlock = characterOf(strictCharacter("warlock-10-drow"));
  expect([
    currentId(fighter, "class/fighter/Second Wind"),
    currentId(fighter, "feat/grappler/Grappler"),
    currentId(fighter, "class/fighter/second-wind"),
    currentId(fighter, "pick/fighter/fighting-style"),
    currentId(fighter, "class/monk/Ki"),
    currentId(warlock, "class/warlock/Eldritch Invocation: Agonizing Blast"),
    currentId(warlock, "race/Fey Ancestry"),
  ]).toEqual([
    "class/fighter/second-wind",
    "feat/grappler/pin",
    "class/fighter/second-wind",
    "pick/fighter/fighting-style",
    "class/monk/Ki",
    "class/warlock/invocation/agonizing-blast",
    "race/elf/fey-ancestry",
  ]);
});

test("an old record without a number has full hit points, and its old spent uses are not read again", () => {
  const FEATURES_USED = "orcpub.dnd.e5.character/features-used";
  const used = withOldValues(strictEntity("fighter-11"), { [FEATURES_USED]: { "~:orcpub.dnd.e5.units/rest": { "~#set": ["Action Surge-0"] } } });
  expect(fromStrict(used).play).toEqual(engine2014().NEW_PLAY);
});

describe("the build in a form", () => {
  const formPlay = (key: string, changes: Partial<PlayForm> = {}): PlayForm => {
    const creature = engine2014().getRecord("monsters", key)!;
    return { source: "wild-shape", creature, currentHp: null, hitDiceSpent: 0, unmerged: [], spent: {}, ...changes };
  };
  const druid = () => buildCharacter([["druid", 5]]);
  const inForm = (character: PlayedEntity, form: PlayForm) => characterOf(withPlay(character, { form: structuredClone(form) }));

  test("is beside the normal one, and only with a form", () => {
    const character = druid();
    expect(characterOf(character)).not.toHaveProperty("inForm");
    const wolf = inForm(character, formPlay("wolf"));
    expect(wolf.built).toBe(characterOf(character).built);
    expect(wolf.inForm?.built.abilities).toMatchObject({ str: 12, dex: 15, con: 12, wis: 15 });
    expect(wolf.inForm?.built.maxHitPoints).toBe(wolf.built.maxHitPoints);
    expect(wolf.inForm?.entity).toBe(character.entity);
  });

  test("stays after a change of the hit points, the Hit Dice, the spent counts and the notes", () => {
    const character = druid();
    const first = inForm(character, formPlay("wolf")).inForm?.built;
    expect(inForm(character, formPlay("wolf", { currentHp: 3, hitDiceSpent: 1, spent: { Bite: 1 }, ownCast: true })).inForm?.built).toBe(first);
    const entity = { ...character.entity, values: { ...character.entity.values, details: { notes: "New" } } };
    expect(inForm({ ...character, entity }, formPlay("wolf")).inForm?.built).toBe(first);
  });

  test.each<[string, Partial<PlayForm>]>([
    ["the source", { source: "polymorph" }],
    ["the creature", { creature: { armorClass: 20 } as PlayForm["creature"] }],
    ["the abilities that stay", { source: "polymorph", keeps: ["wis"] }],
    ["the unmerged items", { unmerged: ["armor/shield"] }],
    ["the pick of the Armor Class", { shownAc: "form" }],
  ])("is new after a change of %s", (_, changes) => {
    const character = druid();
    const wolf = formPlay("wolf");
    const first = inForm(character, wolf).inForm?.built;
    const creature = { ...wolf.creature, ...changes.creature };
    expect(inForm(character, { ...wolf, ...changes, creature }).inForm?.built).not.toBe(first);
  });
});
