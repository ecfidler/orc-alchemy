// Customize (ORC-134): the save step and the origin of an option, without React.

import { optionKeyOf } from "@orc-alchemy/engine/2014/stored";
import { beforeAll, expect, test } from "vitest";
import { evaluationOf } from "./character-2014.ts";
import { BACKGROUND_TYPE } from "./content.ts";
import { CUSTOM_PACK, copyKey, formRecord, newCopy, optionOrigin, pruneCustom, saveCopy } from "./custom.ts";
import { type Content, type Entity2014, engine2014, loadEngine2014, type StoredPlugin } from "./engine-2014.ts";
import { ARTISAN, BACKGROUND_PACK, SAGE, SAGE_PACKS, TAGGED_BACKGROUNDS, withSage } from "./test-backgrounds.ts";
import { withPicks } from "./test-characters.ts";
import { backgroundParts, buildWith, noEditCopy, raceParts, SRD } from "./test-customize.ts";
import { FEAT_PACK, FEATS_AT, fighter20, SKILL, SKILL_EXPERT } from "./test-feats.ts";
import { RACE_PACKS, RACE_TYPE, SYLVAR, TAGGED_RACES, withHillDwarf, withSylvar, wizard1 } from "./test-races.ts";

beforeAll(() => loadEngine2014());
const FEATS = "~:orcpub.dnd.e5/feats";
const FEAT_TYPE = "orcpub.dnd.e5/feats" as const;
const COPY_OF = "~:orc-alchemy.content/copy-of";
const LANGUAGES = { "~:orcpub.dnd.e5/languages": { "~:sylvan-custom": { "~:key": "~:sylvan-custom", "~:name": "Sylvan Custom" } } };

const PACKS = { [FEAT_PACK]: { [FEATS]: { "~:skill-expert": SKILL_EXPERT } } };
const SAGES: Content = { homebrew: SAGE_PACKS };
const RACES: Content = { homebrew: RACE_PACKS };

/** fighter-20 with the pack feat Skill Expert in place of Grappler, and Arcana for its skill choice. */
function withSkillExpert(): Entity2014 {
  const content = { homebrew: PACKS };
  return withPicks(
    { entity: engine2014().removeOption(fighter20(), FEATS_AT, "grappler") },
    [
      [FEATS_AT, "skill-expert"],
      [SKILL, "skill"],
      [[...SKILL, "skill", "skill-proficiency"], "arcana"],
    ],
    content,
  ).entity;
}
const skills = (entity: Entity2014, custom?: StoredPlugin) => buildWith(entity, { homebrew: PACKS }, custom).built.skillProficiencies;
const optionsAt = (entity: Entity2014, path: string[]) =>
  engine2014()
    .optionsAt(entity, path)
    .map(({ key }) => key);
const offered = (entity: Entity2014, content: Content, custom: StoredPlugin, path: string) =>
  buildWith(entity, content, custom)
    .selections.find((s) => s.actualPath.join("/") === path)
    ?.options.map(({ key }) => key);

test("copyKey of a feat is the key of the name without a dash at either end", () => {
  expect(copyKey(FEAT_TYPE, "Skill Expert (Custom)")).toBe("skill-expert-custom");
  expect(copyKey(FEAT_TYPE, "Grappler's Edge!")).toBe("grapplers-edge");
  expect(copyKey(FEAT_TYPE, "()")).toBe("");
});

test("optionOrigin tells a custom copy, a pack item and a built-in apart", () => {
  const custom = { [FEATS]: { "~:skill-expert": { "~:key": "~:skill-expert", "~:name": "Mine" } } };
  expect(optionOrigin(PACKS, custom, FEAT_TYPE, "skill-expert")).toEqual({ from: "custom", item: { "~:key": "~:skill-expert", "~:name": "Mine" } });
  expect(optionOrigin(PACKS, undefined, FEAT_TYPE, "skill-expert")).toEqual({ from: "pack", pack: FEAT_PACK, item: SKILL_EXPERT });
  expect(optionOrigin(PACKS, undefined, FEAT_TYPE, "grappler")).toEqual({ from: "built-in" });
  expect(optionOrigin(undefined, undefined, FEAT_TYPE, "skill-expert")).toEqual({ from: "built-in" });
  // The last pack with the key wins; an item with the old app's off flag is not there.
  const two = { ...PACKS, Later: { [FEATS]: { "~:skill-expert": { "~:key": "~:skill-expert", "~:name": "Later" } } } };
  expect(optionOrigin(two, undefined, FEAT_TYPE, "skill-expert")).toMatchObject({ pack: "Later" });
  const off = { ...PACKS, Later: { [FEATS]: { "~:skill-expert": { "~:key": "~:skill-expert", "~:name": "Later", "~:disabled?": true } } } };
  expect(optionOrigin(off, undefined, FEAT_TYPE, "skill-expert")).toMatchObject({ pack: FEAT_PACK });
  expect(formRecord(SKILL_EXPERT)).toEqual({
    "~:name": "Skill Expert",
    "~:description": "You know skills.",
    "~:ability-increases": { "~#set": [] },
    "~:props": { "~:skill-tool-choice": 1 },
  });
});

test("newCopy opens with the pack item or the stored form of the SRD record, with the name of a copy and the key of the original", () => {
  expect(newCopy({ homebrew: PACKS }, FEAT_TYPE, "skill-expert", "Skill Expert")).toEqual({
    ...formRecord(SKILL_EXPERT),
    "~:name": "Skill Expert (Custom)",
    "~:orc-alchemy.content/copy-of-pack": FEAT_PACK,
    [COPY_OF]: "~:skill-expert",
  });
  const grappler = newCopy(SRD, FEAT_TYPE, "grappler", "Grappler")!;
  expect(grappler).toMatchObject({ "~:name": "Grappler (Custom)", [COPY_OF]: "~:grappler" });
  expect(grappler["~:description"]).toMatch(/advantage on attack rolls against a creature you are grappling/);
  expect(grappler).not.toHaveProperty("~:key");
  expect(newCopy(SRD, FEAT_TYPE, "no-such-feat", "No Such Feat")).toBeUndefined();
});

test("newCopy of a pack item that is a copy names the first original", () => {
  const stone = { ...newCopy(SRD, RACE_TYPE, "dwarf", "Dwarf"), "~:key": "~:stone-dwarf", "~:name": "Stone Dwarf" };
  const content = { homebrew: { Stone: { [TAGGED_RACES]: { "~:stone-dwarf": stone } } } };
  expect(newCopy(content, RACE_TYPE, "stone-dwarf", "Stone Dwarf")).toMatchObject({ "~:name": "Stone Dwarf (Custom)", [COPY_OF]: "~:dwarf" });
});

test("saveCopy writes the copy and selects it in place of the feat of a class level, and the feat's choices stay", () => {
  const entity = withSkillExpert();
  expect(skills(entity)).toContain("arcana");
  const { item, saved } = noEditCopy({ entity }, FEAT_TYPE, [...FEATS_AT, "skill-expert"], "Skill Expert", { homebrew: PACKS });
  expect(saved.custom).toEqual({
    [FEATS]: { "~:skill-expert-custom": { ...item, "~:key": "~:skill-expert-custom", "~:option-pack": CUSTOM_PACK } },
  });
  expect(optionsAt(saved.entity, FEATS_AT)).toEqual(["skill-expert-custom"]);
  expect(saved.removed).toEqual([]);
  expect(skills(saved.entity, saved.custom)).toContain("arcana");
  // The original is still a feat to pick.
  expect(offered(saved.entity, { homebrew: PACKS }, saved.custom, FEATS_AT.join("/"))).toEqual(
    expect.arrayContaining(["skill-expert", "skill-expert-custom", "grappler"]),
  );
});

test("saveCopy replaces an edited copy, and with a new name removes the old item and remaps again", () => {
  const content = { homebrew: PACKS };
  const item = { ...formRecord(SKILL_EXPERT), "~:name": "Skill Expert (Custom)" };
  const first = saveCopy(withSkillExpert(), LANGUAGES, content, { contentType: FEAT_TYPE, path: [...FEATS_AT, "skill-expert"], item });
  const edit = { contentType: FEAT_TYPE, path: [...FEATS_AT, "skill-expert-custom"], replacedKey: "skill-expert-custom" };
  const same = saveCopy(first.entity, first.custom, content, { ...edit, item: { ...item, "~:description": "Changed." } });
  expect(same.entity).toEqual(first.entity);
  expect(same.custom).toEqual({
    ...LANGUAGES,
    [FEATS]: { "~:skill-expert-custom": { ...item, "~:description": "Changed.", "~:key": "~:skill-expert-custom", "~:option-pack": CUSTOM_PACK } },
  });

  const renamed = saveCopy(same.entity, same.custom, content, { ...edit, item: { ...item, "~:name": "Skill Savant" } });
  // The old item goes, and other content types stay.
  expect(renamed.custom).toEqual({
    ...LANGUAGES,
    [FEATS]: { "~:skill-savant": { ...item, "~:name": "Skill Savant", "~:key": "~:skill-savant", "~:option-pack": CUSTOM_PACK } },
  });
  expect(optionsAt(renamed.entity, FEATS_AT)).toEqual(["skill-savant"]);
  expect(skills(renamed.entity, renamed.custom)).toContain("arcana");
  expect(() => saveCopy(renamed.entity, renamed.custom, content, { ...edit, path: [...FEATS_AT, "skill-savant"], item: { "~:name": "!" } })).toThrow(
    "The copy needs a name",
  );
});

// Customize a background (ORC-135). The engine keys a background by the name, not by the stored key.

test("copyKey gives a background copy the engine's key of its name, with its dashes, and a feat copy the key without the dashes", () => {
  expect(copyKey(BACKGROUND_TYPE, "Sage (Custom)")).toBe("sage-custom-");
  expect(copyKey(FEAT_TYPE, "Sage (Custom)")).toBe("sage-custom");
  expect(copyKey(BACKGROUND_TYPE, "Sage")).toBe("sage");
  expect(copyKey(BACKGROUND_TYPE, "()")).toBe("");
  // The engine gives the option the key of the name and ignores the stored key.
  for (const stored of ["sage-custom", "sage-custom-"]) {
    const custom = { [TAGGED_BACKGROUNDS]: { [`~:${stored}`]: { ...SAGE, "~:key": `~:${stored}`, "~:name": "Sage (Custom)", "~:option-pack": CUSTOM_PACK } } };
    const keys = offered(fighter20(), SRD, custom, "background");
    expect(keys).toContain("sage-custom-");
    expect(keys).not.toContain("sage-custom");
  }
});

test("optionOrigin finds a background by the key of its name, as the engine does", () => {
  // A pack background whose stored key is not the key of its name (ORC-130).
  const odd = { ...SAGE, "~:key": "~:old-sage" };
  const packs = { [BACKGROUND_PACK]: { [TAGGED_BACKGROUNDS]: { "~:old-sage": odd } } };
  expect(optionOrigin(packs, undefined, BACKGROUND_TYPE, "sage")).toEqual({ from: "pack", pack: BACKGROUND_PACK, item: odd });
  expect(optionOrigin(packs, undefined, BACKGROUND_TYPE, "old-sage")).toEqual({ from: "built-in" });
  const copy = { ...SAGE, "~:key": "~:sage-custom-", "~:name": "Sage (Custom)" };
  expect(optionOrigin(packs, { [TAGGED_BACKGROUNDS]: { "~:sage-custom-": copy } }, BACKGROUND_TYPE, "sage-custom-")).toEqual({ from: "custom", item: copy });
  expect(optionOrigin(packs, undefined, BACKGROUND_TYPE, "acolyte")).toEqual({ from: "built-in" });
});

test("saveCopy selects a background copy by the engine's key; its tool choice stays, and an edit and a rename keep the sheet", () => {
  const entity = withSage();
  const original = backgroundParts(entity, SAGES);
  expect(original).toEqual({
    background: "sage",
    skills: ["arcana", "history"],
    tools: ["smiths-tools", "thieves-tools"],
    languages: 2,
    equipment: ["ink", "ink-pen"],
    gold: ["gp ×10"],
    features: ["Researcher"],
  });
  const { item, saved: first } = noEditCopy({ entity }, BACKGROUND_TYPE, ["background", "sage"], "Sage", SAGES);
  expect(first.custom).toEqual({ [TAGGED_BACKGROUNDS]: { "~:sage-custom-": { ...item, "~:key": "~:sage-custom-", "~:option-pack": CUSTOM_PACK } } });
  expect(backgroundParts(first.entity, SAGES, first.custom)).toEqual({ ...original, background: "sage-custom-" });
  expect(optionsAt(first.entity, ["background", "sage-custom-", ARTISAN[2]])).toEqual(["smiths-tools"]);
  expect(evaluationOf(first.entity, first.content).unresolved).toEqual([]);
  expect(pruneCustom(first.entity, first.custom)).toBe(first.custom);

  const edit = { contentType: BACKGROUND_TYPE, path: ["background", "sage-custom-"], replacedKey: "sage-custom-" } as const;
  const edited = { ...item, "~:help": "Changed." };
  const same = saveCopy(first.entity, first.custom, SAGES, { ...edit, path: [...edit.path], item: edited });
  expect(same.entity).toEqual(first.entity);
  expect(same.custom).toEqual({ [TAGGED_BACKGROUNDS]: { "~:sage-custom-": { ...edited, "~:key": "~:sage-custom-", "~:option-pack": CUSTOM_PACK } } });

  const renamed = saveCopy(same.entity, same.custom, SAGES, { ...edit, path: [...edit.path], item: { ...edited, "~:name": "Loremaster!" } });
  expect(renamed.custom).toEqual({
    [TAGGED_BACKGROUNDS]: { "~:loremaster-": { ...edited, "~:name": "Loremaster!", "~:key": "~:loremaster-", "~:option-pack": CUSTOM_PACK } },
  });
  expect(backgroundParts(renamed.entity, SAGES, renamed.custom)).toEqual({ ...original, background: "loremaster-" });
  expect(pruneCustom(renamed.entity, renamed.custom)).toBe(renamed.custom);
  // The original stays a background to pick.
  expect(offered(renamed.entity, SAGES, renamed.custom, "background")).toEqual(expect.arrayContaining(["sage", "loremaster-", "acolyte"]));
});

test("saveCopy of an edit names a pick that the edited copy no longer offers, by its path before the save, and removes it", () => {
  const { item, saved: first } = noEditCopy({ entity: withSage() }, BACKGROUND_TYPE, ["background", "sage"], "Sage", SAGES);
  expect(first.removed).toEqual([]);
  // Edit custom removes the artisan's tool choice of the copy.
  const { "~:tool-options": _, ...profs } = SAGE["~:profs"];
  const edited = saveCopy(first.entity, first.custom, SAGES, {
    contentType: BACKGROUND_TYPE,
    path: ["background", "sage-custom-"],
    item: { ...item, "~:profs": profs },
    replacedKey: "sage-custom-",
  });
  const tool = ["background", "sage-custom-", ARTISAN[2]];
  expect(edited.removed).toEqual([[...tool, "smiths-tools"]]);
  expect(edited.entity).toEqual(engine2014().removeOption(first.entity, tool, "smiths-tools"));
  expect(backgroundParts(edited.entity, SAGES, edited.custom).tools).toEqual(["thieves-tools"]);
  expect(evaluationOf(edited.entity, edited.content).unresolved).toEqual([]);
});

test("a background copy that drops the language choice removes the last language pick over the maximum (ORC-356)", () => {
  // The Human gives one pick and Sage one, and the character has these two.
  const entity = withSage();
  expect(optionsAt(entity, ["languages"])).toEqual(["elvish", "draconic"]);
  const { "~:language-options": _, ...profs } = SAGE["~:profs"];
  const item = { ...newCopy(SAGES, BACKGROUND_TYPE, "sage", "Sage"), "~:profs": profs };
  const saved = saveCopy(entity, undefined, SAGES, { contentType: BACKGROUND_TYPE, path: ["background", "sage"], item });
  expect(saved.removed).toEqual([["languages", "draconic"]]);
  expect(optionsAt(saved.entity, ["languages"])).toEqual(["elvish"]);
});

test("optionKeyOf gives a background the key of its name, with its dashes, and another item its stored key", () => {
  expect(optionKeyOf(BACKGROUND_TYPE, { "~:key": "~:old-sage", "~:name": "Sage (Custom)" }, "~:old-sage")).toBe("sage-custom-");
  expect(optionKeyOf(BACKGROUND_TYPE, { "~:key": "~:old-sage" }, "~:old-sage")).toBe("old-sage");
  expect(optionKeyOf(BACKGROUND_TYPE, {}, "~:at-key")).toBe("at-key");
  expect(optionKeyOf(FEAT_TYPE, { "~:key": "~:skill-expert", "~:name": "Other Name" }, "~:skill-expert")).toBe("skill-expert");
});

// Customize a race (ORC-136). The engine keys a race, as a feat, by its stored key.
test("a race copy has the key of its name without the dashes, and the engine keys the race by the stored key", () => {
  expect(copyKey(RACE_TYPE, "Sylvar (Custom)")).toBe("sylvar-custom");
  expect(copyKey(RACE_TYPE, "Dwarf")).toBe("dwarf");
  // The stored key, not the key of the name, is the option's key.
  const custom = { [TAGGED_RACES]: { "~:other-key": { ...SYLVAR, "~:key": "~:other-key", "~:name": "Sylvar (Custom)", "~:option-pack": CUSTOM_PACK } } };
  const keys = offered(fighter20(), SRD, custom, "race");
  expect(keys).toContain("other-key");
  expect(keys).not.toContain("sylvar-custom");
  expect(optionOrigin(RACE_PACKS, undefined, RACE_TYPE, "sylvar")).toEqual({ from: "pack", pack: "Race Pack", item: SYLVAR });
  expect(optionOrigin(RACE_PACKS, undefined, RACE_TYPE, "dwarf")).toEqual({ from: "built-in" });
});

test("saveCopy selects a pack race copy, and the sheet keeps its abilities, speed, languages, its subrace and the feature with its uses", () => {
  const entity = withSylvar(true);
  const original = raceParts(entity, RACES);
  expect(original).toMatchObject({
    race: "sylvar",
    subrace: "deep-sylvar",
    abilities: { str: 19, dex: 17, con: 19, int: 13, wis: 14, cha: 9 },
    speed: 35,
    darkvision: 60,
    features: [{ name: "Leafstep", uses: 1 }],
  });
  const { item, saved } = noEditCopy({ entity }, RACE_TYPE, ["race", "sylvar"], "Sylvar", RACES);
  expect(saved.key).toBe("sylvar-custom");
  expect(saved.removed).toEqual([]);
  expect(saved.custom).toEqual({ [TAGGED_RACES]: { "~:sylvar-custom": { ...item, "~:key": "~:sylvar-custom", "~:option-pack": CUSTOM_PACK } } });
  expect(raceParts(saved.entity, RACES, saved.custom)).toEqual({ ...original, race: "sylvar-custom" });
  expect(evaluationOf(saved.entity, saved.content).unresolved).toEqual([]);
  expect(pruneCustom(saved.entity, saved.custom)).toBe(saved.custom);
});

test("a copy of an SRD race with no edits keeps the subrace, the picks under it and the sheet", () => {
  const dwarf = withPicks({ entity: withHillDwarf() }, [[["race", "dwarf", "tool-proficiency"], "smiths-tools"]]).entity;
  const cases: [entity: Entity2014, race: string, name: string][] = [
    [dwarf, "dwarf", "Dwarf"],
    [wizard1(), "elf", "Elf"],
    // Without his pick of Common, which the Human gives him already.
    [engine2014().removeOption(fighter20(), ["languages"], "common"), "human", "Human"],
  ];
  for (const [entity, race, name] of cases) {
    const { saved } = noEditCopy({ entity }, RACE_TYPE, ["race", race], name);
    expect(saved.removed, race).toEqual([]);
    expect(raceParts(saved.entity, SRD, saved.custom), race).toEqual({ ...raceParts(entity, SRD), race: `${race}-custom` });
  }
});

test("a race copy that was saved with no name of its original has only what it holds: the subrace goes, and saveCopy names it", () => {
  const { [COPY_OF]: _, ...item } = newCopy(RACES, RACE_TYPE, "sylvar", "Sylvar")!;
  const saved = saveCopy(withSylvar(true), undefined, RACES, { contentType: RACE_TYPE, path: ["race", "sylvar"], item });
  expect(saved.removed).toEqual([["race", "sylvar", "subrace", "deep-sylvar"]]);
  expect(raceParts(saved.entity, RACES, saved.custom)).toEqual({ ...raceParts(withSylvar(), RACES), race: "sylvar-custom" });
});
