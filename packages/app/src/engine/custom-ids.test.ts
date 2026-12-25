// The ids of an option that Customize replaces with a copy (ORC-543): the spent uses, the closed entries and the
// organization of the sheet move to the copy (saveCopy, withCopiedIds).
import { beforeAll, expect, test } from "vitest";
import { closedIds, setClosedIds } from "./closed.ts";
import { copyKey, newCopy, saveCopy, withCopiedIds } from "./custom.ts";
import { loadEngine } from "./engine.ts";
import { engine2014 } from "./engine-2014.ts";
import { organization, setOrganization } from "./organization.ts";
import { sheetOf } from "./sheet.ts";
import { withPicks } from "./test-characters.ts";
import { FEAT_PACK, FEATS_AT, fighter20, SKILL_EXPERT } from "./test-feats.ts";
import { RACE_PACKS, RACE_TYPE } from "./test-races.ts";

beforeAll(() => loadEngine());

const SRD = { homebrew: undefined };
const BREATH = "race/dragonborn/breath-weapon";
const RESISTANCE = "race/dragonborn/damage-resistance";
const SURGE = "class/fighter/action-surge";

const dragonborn = () =>
  withPicks({ entity: fighter20() }, [
    [["race"], "dragonborn"],
    [["race", "dragonborn", "draconic-ancestry"], "red"],
  ]).entity;

test("a copy of the Dragonborn keeps the spent Breath Weapon, the closed entry and the organization; so does a copy with another name", () => {
  const organized = setOrganization(setClosedIds(dragonborn(), [RESISTANCE, SURGE]), {
    userTabs: [{ id: "user/1", name: "Fire", items: [BREATH, SURGE] }],
    orders: { actions: [SURGE, "attack/dragonborn/breath-weapon"] },
  });
  const play = { ...engine2014().NEW_PLAY, spent: { [BREATH]: 1, [SURGE]: 1 } };
  const item = newCopy(SRD, RACE_TYPE, "dragonborn", "Dragonborn")!;
  const first = saveCopy(organized, undefined, SRD, { contentType: RACE_TYPE, path: ["race", "dragonborn"], item });
  const moved = withCopiedIds(play, first.idOf);

  /** What each part has for a race with the key. */
  const expectIds = (key: string, { entity, content }: typeof first, spent: object) => {
    expect(spent).toEqual({ [`race/${key}/breath-weapon`]: 1, [SURGE]: 1 });
    expect(closedIds(entity)).toEqual([`race/${key}/damage-resistance`, SURGE]);
    expect(organization(entity)).toEqual({
      userTabs: [{ id: "user/1", name: "Fire", items: [`race/${key}/breath-weapon`, SURGE] }],
      orders: { actions: [SURGE, `attack/${key}/breath-weapon`] },
    });
    const breath = sheetOf({ entity, play: { ...play, spent: spent as Record<string, number> } }, content).features.actions.find(
      ({ name }) => name === "Breath Weapon",
    );
    expect(breath).toMatchObject({ id: `race/${key}/breath-weapon`, uses: { amount: 1, spent: 1 } });
  };
  expectIds("dragonborn-custom", first, moved.spent);

  const renamed = saveCopy(first.entity, first.custom, SRD, {
    contentType: RACE_TYPE,
    path: ["race", "dragonborn-custom"],
    item: { ...item, "~:name": "Ember Kin" },
    replacedKey: "dragonborn-custom",
  });
  expectIds("ember-kin", renamed, withCopiedIds(moved, renamed.idOf).spent);
});

test("a copy of a feat keeps the spent uses of the feat, and those of a race with another key stay", () => {
  const content = { homebrew: { [FEAT_PACK]: { "~:orcpub.dnd.e5/feats": { "~:skill-expert": SKILL_EXPERT } } } };
  const { entity } = withPicks({ entity: fighter20() }, [[FEATS_AT, "skill-expert"]], content);
  const item = newCopy(content, "orcpub.dnd.e5/feats", "skill-expert", "Skill Expert")!;
  const { idOf } = saveCopy(entity, undefined, content, { contentType: "orcpub.dnd.e5/feats", path: [...FEATS_AT, "skill-expert"], item });
  const ids = ["feat/skill-expert", "feat/skill-expert/luck", "innate/skill-expert/light", "feat/skill-expertise/luck", "race/human/luck"];
  expect(ids.map(idOf)).toEqual([
    "feat/skill-expert-custom",
    "feat/skill-expert-custom/luck",
    "innate/skill-expert-custom/light",
    "feat/skill-expertise/luck",
    "race/human/luck",
  ]);
});

test("the copy of a pack option names its pack, and the copy of an SRD option does not", () => {
  const PACK = "~:orc-alchemy.content/copy-of-pack";
  expect(newCopy({ homebrew: RACE_PACKS }, RACE_TYPE, "sylvar", "Sylvar")).toMatchObject({ [PACK]: "Race Pack" });
  expect(newCopy(SRD, RACE_TYPE, "elf", "Elf")).not.toHaveProperty([PACK]);
  expect(copyKey(RACE_TYPE, "Ember Kin")).toBe("ember-kin");
});
