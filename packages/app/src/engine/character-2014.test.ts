// Tests of the seam to the engine of 2014 (character-2014.ts, ORC-543): the character of a stored entity, the content that
// goes to the engine, and the play state that goes back to the stored keys.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, test } from "vitest";
import { type Character2014, characterOf, currentId, withPlay } from "./character-2014.ts";
import { strictValues } from "./content.ts";
import { characterContent, saveCopy } from "./custom.ts";
import { srdRaceRecord } from "./custom-race.ts";
import { type Content, engine, type Homebrew, loadEngine, type StrictEntity } from "./engine.ts";
import { engine2014, type PlayState } from "./engine-2014.ts";
import { RACE_TYPE, withHillDwarf, wizard1 } from "./test-races.ts";

const fixtures = join(import.meta.dirname, "../../../../fixtures");
const text = (file: string) => readFileSync(join(fixtures, file), "utf8");
const strictOf = (name: string): StrictEntity => JSON.parse(text(`characters/${name}.strict.json`));
const VALUES = "~:orcpub.entity.strict/values";
type Values = Record<string, unknown>;
const valuesOf = (entity: StrictEntity) => ((entity as unknown as Record<string, object>)[VALUES] ?? {}) as Values;
const withValues = (entity: StrictEntity, values: Values) =>
  ({ ...(entity as object), [VALUES]: { ...valuesOf(entity), ...values } }) as unknown as StrictEntity;

/** The hit points in the record: undefined for full hit points. */
const storedHitPoints = (entity: StrictEntity) => strictValues(entity)["~:orcpub.dnd.e5.character/current-hit-points"];

beforeAll(() => loadEngine());

/** The packs and the custom magic items that a fixture names. */
function contentOf(file: string): Content {
  const meta = JSON.parse(text(file.replace(".strict.json", ".meta.json")));
  let homebrew: Homebrew | undefined;
  for (const pack of meta.orcbrew ?? []) {
    homebrew = engine().parseOrcbrew(text(`orcbrew/${pack}`), { name: pack.replace(".orcbrew", ""), existing: homebrew }).data!;
  }
  return { homebrew, ...(meta.magicItems && { magicItems: engine().readServerEdn(text(`magic-items/${meta.magicItems}`)) as object[] }) };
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

describe("the play state that withPlay writes is the play state that characterOf reads", () => {
  const files = ["characters", "legacy"].flatMap((dir) =>
    readdirSync(join(fixtures, dir)).flatMap((file) => (file.endsWith(".strict.json") ? [`${dir}/${file}`] : [])),
  );
  test.each(files)("%s", (file) => {
    const content = contentOf(file);
    // The record of the app is the entity after an import.
    const { entity } = engine().importCharacter(JSON.parse(text(file)));
    const before = JSON.stringify(entity);
    const character = characterOf(entity, content);
    const play = usedPlay(character);
    const written = withPlay(engine(), entity, play, character);
    const read = characterOf(written, content);
    expect(read.play).toEqual(play);
    expect(read.built).toEqual(character.built);
    // Back to a character that has used nothing, and to full hit points.
    const rested: PlayState = { ...play, currentHp: read.built.maxHitPoints, spent: {}, slotsSpent: { regular: {}, pact: 0 }, hitDiceSpent: {}, exhaustion: 0 };
    const back = withPlay(engine(), written, rested, read);
    expect(characterOf(back, content).play).toEqual(rested);
    expect(storedHitPoints(back)).toBeUndefined();
    // No write changes the entity that it starts from.
    expect(JSON.stringify(entity)).toBe(before);
  });
});

test("withPlay writes only the keys whose value changes, and gives the same entity when none does", () => {
  const entity = withValues(strictOf("fighter-20"), { "~:orc-alchemy.play/ac-pick": { "~:armor": "~:plate" } });
  const character = characterOf(entity);
  expect(withPlay(engine(), entity, { ...character.play }, character)).toBe(entity);
  const hurt = withPlay(engine(), entity, { ...character.play, tempHp: 4 }, character);
  expect(valuesOf(hurt)).toEqual({ ...valuesOf(entity), "~:orc-alchemy.play/temp-hit-points": 4 });
});

test("full hit points have no number, and the maximum that exhaustion halves has one", () => {
  const entity = strictOf("fighter-20");
  const character = characterOf(entity);
  const { maxHitPoints } = character.built;
  const hurt = withPlay(engine(), entity, { ...character.play, currentHp: 10 }, character);
  expect(storedHitPoints(hurt)).toBe(10);
  const full = withPlay(engine(), hurt, { ...character.play, currentHp: maxHitPoints }, characterOf(hurt));
  expect(storedHitPoints(full)).toBeUndefined();
  const half = Math.floor(maxHitPoints / 2);
  const tired = withPlay(engine(), entity, { ...character.play, currentHp: half, exhaustion: 4 }, character);
  expect([storedHitPoints(tired), characterOf(tired).play.exhaustion]).toEqual([half, 4]);
  const { play } = characterOf(tired);
  expect(characterOf(withPlay(engine(), tired, { ...play, exhaustion: 3 }, characterOf(tired))).play.currentHp).toBe(half);
});

test("the spent counts are written by the ids of the engine, and the old key goes", () => {
  const old = withValues(strictOf("fighter-20"), {
    "~:orc-alchemy.play/uses-spent": { "~:orcpub.dnd.e5.units/rest": { "Action Surge": 1 } },
  });
  const character = characterOf(old);
  expect(character.play.spent).toEqual({ "class/fighter/action-surge": 1 });
  const spent = { ...character.play.spent, "class/fighter/second-wind": 1 };
  const values = valuesOf(withPlay(engine(), old, { ...character.play, spent }, character));
  expect(values["~:orc-alchemy.play/spent"]).toEqual(spent);
  expect(values).not.toHaveProperty("~:orc-alchemy.play/uses-spent");
});

test("the same entity and content give the same character; a change of the play state builds the character no second time", () => {
  const content: Content = { homebrew: undefined };
  const entity = strictOf("wizard-5");
  const character = characterOf(entity, content);
  expect(characterOf(entity, content)).toBe(character);
  const hurt = withPlay(engine(), entity, { ...character.play, currentHp: 3 }, character);
  expect(characterOf(hurt, content).built).toBe(character.built);
  // The old engine takes an entity as a text too.
  expect(characterOf(JSON.stringify(entity) as unknown as StrictEntity, content).play).toEqual(character.play);
});

test("the custom content of the character goes to the engine apart from the packs", async () => {
  const item = { ...(await srdRaceRecord("dwarf"))!, "~:name": "Dwarf (Custom)" };
  const { entity, custom } = saveCopy(withHillDwarf(wizard1()), undefined, { homebrew: undefined }, { contentType: RACE_TYPE, path: ["race", "dwarf"], item });
  const { options, unresolved, built } = characterOf(entity, characterContent({ homebrew: undefined }, custom));
  expect(options.packs ?? []).toEqual([]);
  expect(unresolved).toEqual([]);
  expect(built.speed).toBe(25);
  // Without its content, the race does not resolve.
  expect(characterOf(entity).unresolved.length).toBeGreaterThan(0);
});

test("currentId gives the engine id of an id of an older record, and leaves another id as it is", () => {
  const fighter = characterOf(strictOf("fighter-20"));
  const warlock = characterOf(strictOf("warlock-10-drow"));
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
