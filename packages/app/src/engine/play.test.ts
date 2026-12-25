// Tests of the play state in the record: it goes through the exports, the changes of the entity and the read of an older
// record. The rules of the play state and the read of each old key are in the tests of @orc-alchemy/engine.
import { beforeAll, expect, test } from "vitest";
import { characterOf, type PlayedEntity, playToStore } from "./character-2014.ts";
import { loadEngine } from "./engine.ts";
import { engine2014, type StoredPlay } from "./engine-2014.ts";
import { characterFile, exportBundle, readCharacterFile } from "./import.ts";
import { acPick, setAcPick } from "./play.ts";
import { usesChange } from "./play-change.ts";
import { sheetOf } from "./sheet.ts";
import { allFeatures } from "./sheet-features.ts";
import { fromStrict, type OldEntity, strictCharacter, strictEntity, withOldValues } from "./test-characters.ts";
import { afterActions, playOf, withPlay } from "./test-play.ts";

beforeAll(() => loadEngine());

const warlock = () => strictCharacter("warlock-10-drow");

const USED: StoredPlay = {
  currentHp: 31,
  tempHp: 8,
  deathSaves: { successes: 2, failures: 1 },
  hitDiceSpent: { d8: 3 },
  spent: { "class/warlock/invocation/mire-the-mind": 1 },
  slotsSpent: { regular: {}, pact: 1 },
  concentration: "hex",
  conditions: ["poisoned", "prone"],
  exhaustion: 2,
  inspiration: true,
};

test("the play state and the AC pick go through a change of level, an export and an import", () => {
  const { entity } = warlock();
  const picked: PlayedEntity = { entity: setAcPick(entity, { armor: "leather", shield: null }), play: USED };
  const { built, options } = characterOf(picked);
  expect(playToStore(characterOf(picked).play, characterOf(picked))).toEqual(USED);
  // The play state changes nothing in the build.
  expect(built).toEqual(characterOf({ entity }).built);

  const higher = engine2014().setClassLevel(picked.entity, "warlock", 11, options);
  const lower = engine2014().setClassLevel(higher, "warlock", 10, options);
  expect(characterOf({ ...picked, entity: higher }).built.classLevels.warlock).toBe(11);
  for (const next of [higher, lower]) {
    expect(acPick(next)).toEqual({ armor: "leather", shield: null });
    expect(playOf({ entity: next, play: USED })).toEqual(USED);
  }

  for (const file of [characterFile(picked), exportBundle([picked], "test")]) {
    expect(readCharacterFile(JSON.stringify(file)).characters[0]).toMatchObject(picked);
  }
});

test("setAcPick with null takes the pick away", () => {
  const { entity } = warlock();
  expect(acPick(entity)).toBeNull();
  const picked = setAcPick(entity, { armor: null, shield: null });
  expect(acPick(picked)).toEqual({ armor: null, shield: null });
  expect(setAcPick(picked, null).values).toEqual(entity.values);
});

test("a value of an older record that is not valid reads as the empty state, and a count above its limit as the limit", () => {
  const empty = { ...engine2014().NEW_PLAY };
  const old = (values: Record<string, unknown>) => fromStrict(withOldValues(strictEntity("warlock-10-drow"), values));
  const junk = old({
    "orcpub.dnd.e5.character/current-hit-points": "12",
    "orc-alchemy.play/temp-hit-points": 2.5,
    "orc-alchemy.play/death-saves": [2, 1],
    "orc-alchemy.play/hit-dice-spent": "~i10",
    "orc-alchemy.play/uses-spent": { "~:x": [1] },
    "orc-alchemy.play/concentration": "bless",
    "orc-alchemy.play/conditions": { "~#set": "~:prone" },
    "orc-alchemy.play/exhaustion": -2,
    "orc-alchemy.play/inspiration": "true",
    "orc-alchemy.play/ac-pick": { "~:armor": 3 },
  });
  expect(junk.play).toEqual(empty);
  expect(acPick(junk.entity)).toBeNull();

  const partly = old({
    "orcpub.dnd.e5.character/current-hit-points": 500,
    "orc-alchemy.play/death-saves": { "~:successes": 7, "~:failures": "x" },
    "orc-alchemy.play/hit-dice-spent": { "~i8": 4, "~i6": 0, "8": 2, "~i10": "2" },
    "orc-alchemy.play/conditions": { "~#set": ["~:prone", "~:bleeding", "poisoned"] },
    "orc-alchemy.play/exhaustion": 8,
    "orc-alchemy.play/ac-pick": { "~:armor": "~:leather" },
  });
  expect(playOf(partly)).toMatchObject({ deathSaves: { successes: 3, failures: 0 }, hitDiceSpent: { d8: 4 }, conditions: ["prone"], exhaustion: 6 });
  expect(acPick(partly.entity)).toEqual({ armor: "leather", shield: null });
  expect(sheetOf(partly).currentHitPoints).toBeNull();
});

/**
 * Cleric 6 / paladin 3 / rogue 1 / wizard 1: one shared count of Channel Divinity (2 uses); Divine Sense (3), Lay on
 * Hands (15), Arcane Recovery (1), and Sneak Attack each turn.
 */
const MULTICLASS = "cleric-6-paladin-3-rogue-1-wizard-1";
const SHARED = "shared/channel-divinity";
const SENSE = "class/paladin/divine-sense";
const HANDS = "class/paladin/lay-on-hands";
const NONE = { [SHARED]: 0, [SENSE]: 0, [HANDS]: 0, "class/wizard/arcane-recovery": 0 };
const multiclass = (values: Record<string, unknown>): OldEntity => withOldValues(strictEntity(MULTICLASS), values);

/** The spent count of each count of the sheet, by id. A use for each turn has no count. */
function shown(character: PlayedEntity) {
  const sheet = sheetOf(character);
  return {
    ...Object.fromEntries(allFeatures(sheet.features).flatMap(({ id, uses }) => (uses && uses.units !== "turn" ? [[id, uses.spent]] : []))),
    ...sheet.resources?.spent,
  };
}

test("an import makes the counts from the uses of Dungeon Master's Vault, only when the record has no counts of the app", () => {
  const old = {
    "orcpub.dnd.e5.character/features-used": {
      // Fewer than 5 uses: one string for each spent circle, and a circle past the amount does not count.
      "~:orcpub.dnd.e5.units/rest": { "~#set": ["Channel Divinity-0", "Channel Divinity-7"] },
      // 5 or more: the string holds the uses left.
      "~:orcpub.dnd.e5.units/long-rest": { "~#set": ["Lay on Hands-12", "Divine Sense-0", "Divine Sense-2"] },
      "~:orcpub.dnd.e5.units/turn": { "~#set": ["Sneak Attack-0"] },
    },
  };
  const spentOf = (entity: OldEntity) => readCharacterFile(JSON.stringify(entity)).characters[0].play.spent;
  expect(spentOf(multiclass(old))).toEqual({ [SHARED]: 1, [SENSE]: 2, [HANDS]: 3 });
  expect(spentOf(multiclass({ ...old, "orc-alchemy.play/spent": { [SENSE]: 1 } }))).toEqual({ [SENSE]: 1 });
  expect(spentOf(multiclass({}))).toEqual({});
});

test("a record with the ids of the old engine shows its counts, and a click keeps the id that no feature has", () => {
  const old = fromStrict(multiclass({ "orc-alchemy.play/spent": { "class/paladin/Divine Sense": 2, "class/barbarian/Rage": 1 } }));
  expect(shown(old)).toEqual({ ...NONE, [SENSE]: 2 });
  const spent = afterActions(old, [usesChange(HANDS, 5)]);
  expect(shown(spent)).toEqual({ ...NONE, [SENSE]: 2, [HANDS]: 5 });
  expect(Object.keys(spent.play.spent).sort()).toEqual(["class/barbarian/Rage", SENSE, HANDS].sort());
  expect(shown(afterActions(spent, [usesChange(SENSE, 0)]))).toEqual({ ...NONE, [HANDS]: 5 });
});

test("a cleric and paladin has one count of Channel Divinity: two old counts read as the larger one", () => {
  const old = fromStrict(multiclass({ "orc-alchemy.play/spent": { "class/cleric/Channel Divinity": 2, "class/paladin/Channel Divinity": 1 } }));
  expect(shown(old)[SHARED]).toBe(2);
  expect(afterActions(old, [usesChange(SHARED, 1)]).play.spent).toEqual({ [SHARED]: 1 });
});

test("a count above the amount shows as the amount, and the record keeps it", () => {
  const above = withPlay(strictCharacter(MULTICLASS), { spent: { [SENSE]: 7 } });
  expect(shown(above)[SENSE]).toBe(3);
  expect(afterActions(above, [usesChange(HANDS, 1)]).play.spent).toEqual({ [SENSE]: 7, [HANDS]: 1 });
});
