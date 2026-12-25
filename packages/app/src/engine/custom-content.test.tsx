// Character-local content (ORC-133): the content of a character with its custom items, which custom items stay, and a
// custom feat with scaled uses on the open character's sheet.
import "fake-indexeddb/auto";
import { act, cleanup, render, renderHook, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, expect, test } from "vitest";
import { CharacterSheet } from "../components/CharacterSheet.tsx";
import { useCharacter, useOpenCharacter } from "../state/character.ts";
import { customHash, summaryFingerprint } from "../storage/characters.ts";
import { evaluationOf } from "./character-2014.ts";
import { CUSTOM_PACK, characterContent, hasCustomItems, pruneCustom } from "./custom.ts";
import { type Content, loadEngine } from "./engine.ts";
import { type Entity2014, engine2014 } from "./engine-2014.ts";
import { buildCharacter } from "./test-characters.ts";

beforeAll(() => loadEngine());
afterEach(() => {
  cleanup();
  useCharacter.setState({ id: null, entity: null, play: null, custom: undefined, dirty: false });
});

const SRD: Content = { homebrew: undefined };
const FEATS = "~:orcpub.dnd.e5/feats";
const BACKGROUNDS = "~:orcpub.dnd.e5/backgrounds";
const RACES = "~:orcpub.dnd.e5/races";
const LANGUAGES = "~:orcpub.dnd.e5/languages";
const feat = (key: string, name: string, more: object = {}) => ({ "~:key": `~:${key}`, "~:name": name, "~:option-pack": CUSTOM_PACK, ...more });
const CUSTOM = {
  [FEATS]: { "~:skill-expert-custom": feat("skill-expert-custom", "Skill Expert Custom", { "~:description": "You are an expert." }) },
  [BACKGROUNDS]: { "~:sage-custom": feat("sage-custom", "Sage Custom") },
  [RACES]: { "~:gnome-custom": feat("gnome-custom", "Gnome Custom", { "~:speed": 30 }) },
  [LANGUAGES]: { "~:sylvan-custom": feat("sylvan-custom", "Sylvan Custom") },
};
/** The entity with a top-level selection of these options; "feats" is where a user takes a feat. */
const withOptions = (entity: Entity2014, key: string, ...keys: string[]): Entity2014 => ({
  ...entity,
  selections: [...entity.selections, { key, options: keys.map((option) => ({ key: option })) }],
});
const withFeats = (entity: Entity2014, ...keys: string[]) => withOptions(entity, "feats", ...keys);

test("characterContent adds the custom items next to the homebrew, and gives the same object for the same pair", () => {
  const pack = { "Some Pack": { [FEATS]: {} } };
  const content: Content = { homebrew: pack };
  expect(characterContent(content, undefined)).toBe(content);
  expect(characterContent(content, { [FEATS]: {} })).toBe(content);
  const custom = { [FEATS]: CUSTOM[FEATS] };
  const result = characterContent(content, custom);
  expect(result).toEqual({ homebrew: pack, custom });
  expect(characterContent(content, custom)).toBe(result);
  expect(characterContent(content, { ...custom })).not.toBe(result);
  expect(characterContent(SRD, custom)).toEqual({ homebrew: undefined, custom });
  expect(hasCustomItems(undefined)).toBe(false);
  expect(hasCustomItems(custom)).toBe(true);
});

test("pruneCustom keeps the feat, background, race and language that the character selects, and drops the others", () => {
  const picks: [string[], string][] = [
    [["race"], "gnome-custom"],
    [["background"], "sage-custom"],
  ];
  const entity = withFeats(buildCharacter([], picks, undefined, characterContent(SRD, CUSTOM)).entity, "skill-expert-custom");
  // A language option elsewhere in the entity, at any depth.
  const all = withOptions(entity, "languages", "sylvan-custom");

  expect(pruneCustom(all, CUSTOM)).toBe(CUSTOM);
  // Without the custom content, each pick is unresolved, with its content type and its key.
  expect(
    evaluationOf(entity)
      .unresolved.map(({ kind, key, path }) => ({ kind, key, path }))
      .sort((a, b) => a.key.localeCompare(b.key)),
  ).toEqual([
    { kind: "race", key: "gnome-custom", path: ["race", "gnome-custom"] },
    { kind: "background", key: "sage-custom", path: ["background", "sage-custom"] },
    { kind: "feat", key: "skill-expert-custom", path: ["feats", "skill-expert-custom"] },
  ]);
  const { [LANGUAGES]: _, ...withoutLanguage } = CUSTOM;
  expect(pruneCustom(entity, CUSTOM)).toEqual(withoutLanguage);
  expect(pruneCustom(engine2014().emptyCharacter(), CUSTOM)).toBeUndefined();
  expect(pruneCustom(entity, undefined)).toBeUndefined();
  // A selected item stays when a loaded pack has its key too: the check does not read the loaded content.
  expect(pruneCustom(entity, { [FEATS]: CUSTOM[FEATS] })).toEqual({ [FEATS]: CUSTOM[FEATS] });
});

test("customHash is short and the same for the same content; summaryFingerprint adds it to the homebrew fingerprint", () => {
  expect(customHash(undefined)).toBeUndefined();
  expect(customHash({ [FEATS]: {} })).toBeUndefined();
  const hash = customHash(CUSTOM)!;
  expect(hash).toMatch(/^[0-9a-z]{1,7}$/);
  expect(customHash(structuredClone(CUSTOM))).toBe(hash);
  expect(customHash({ ...CUSTOM, [LANGUAGES]: {} })).not.toBe(hash);
  expect(summaryFingerprint("abc", undefined)).toBe("abc");
  expect(summaryFingerprint("abc", hash)).not.toBe("abc");
  expect(summaryFingerprint("abc", hash)).not.toBe(summaryFingerprint("", hash));
});

test("a custom feat with scaled uses shows its bubble on the open character's sheet", () => {
  const custom = {
    [FEATS]: {
      "~:tireless-custom": feat("tireless-custom", "Tireless Custom", {
        "~:description": "You keep going.",
        "~:type": "~:b-action",
        // One use for each character level, back on a short rest (engine 0.4.0 :frequency).
        "~:frequency": { "~:units": "~:orcpub.dnd.e5.units/short-rest", "~:amount": { "~:level": true } },
      }),
    },
  };
  const { entity } = buildCharacter([["barbarian", 3]], [[["race"], "human"]]);
  const character = { entity: withFeats(entity, "tireless-custom") };

  const { result } = renderHook(() => useOpenCharacter());
  act(() => useCharacter.getState().load("t", { ...character, custom }));
  const sheet = result.current.sheet!;
  expect(sheet.features.bonusActions.filter((f) => f.name === "Tireless Custom")).toEqual([
    {
      name: "Tireless Custom",
      text: "You keep going.",
      id: "feat/tireless-custom",
      source: { kind: "feat", key: "tireless-custom" },
      level: null,
      type: "bonus action",
      uses: { amount: 3, recharge: "Short rest", units: "short-rest", name: "Tireless Custom", spent: 0 },
    },
  ]);
  render(<CharacterSheet sheet={sheet} />);
  const bubble = within(screen.getByRole("group", { name: "Features & traits" })).getByRole("group", { name: "Tireless Custom" });
  expect(within(bubble).getByRole("img", { name: "Tireless Custom uses spent: 0 of 3" }).querySelectorAll(".ui-slot-circle")).toHaveLength(3);
  expect(within(bubble).getByText("Short rest")).toBeTruthy();

  // Without its custom content, the character has no such feat.
  act(() => useCharacter.getState().load("t", character));
  expect(
    Object.values(result.current.sheet!.features)
      .flat()
      .some((f) => f.name === "Tireless Custom"),
  ).toBe(false);
});
