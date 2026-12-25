// The check of the custom content of an imported character.
// Spec: docs/design/2014-engine.md ("Legacy DMV character and magic-item
// import/export").

import { describe, expect, it } from "vitest";
import { evaluate } from "../facade.ts";
import { checkCustom, parseOrcbrew } from "./index.ts";
import type { StoredMap } from "./stored-helpers.ts";
import { FIXTURES, read } from "./testing.ts";

const FEATS = "~:orcpub.dnd.e5/feats";
const feat = (name: string, key: string): StoredMap => ({ "~:option-pack": "Custom", "~:name": name, "~:key": `~:${key}` });

describe("checkCustom", () => {
  it.each([undefined, null, {}, { [FEATS]: {} }])("gives nothing for %j", (custom) => {
    expect(checkCustom(custom)).toEqual({ custom: undefined, problems: [] });
  });

  it("keeps the valid items as the file has them, and tells why it left out each other one", () => {
    const good = { ...feat("Iron Will", "iron-will"), "~:other": 1 };
    const { custom, problems } = checkCustom({
      [FEATS]: {
        "~:iron-will": good,
        "~:one": feat("One", "two"),
        "~:nameless": { "~:key": "~:nameless" },
        "~:text": "text",
        plain: feat("Plain", "plain"),
      },
      "~:orcpub.dnd.e5/spells": { "~:zap": { ...feat("Zap", "zap"), "~:level": 12, "~:school": "evocation", "~:spell-lists": { "~:wizard": true } } },
      "~:orcpub.dnd.e5/races": ["x"],
      "~:orcpub.dnd.e5/hats": {},
    });
    expect(custom).toEqual({ [FEATS]: { "~:iron-will": good } });
    const type = "orcpub.dnd.e5/feats";
    expect(problems).toEqual([
      { reason: "other-key", type, key: "one", name: "One", optionKey: "two" },
      { reason: "invalid", type, key: "nameless", name: "nameless", fields: [{ path: ["name"], reason: "missing" }] },
      { reason: "not-an-item", type, key: "text", name: "text" },
      { reason: "not-an-item", type, key: "plain", name: "Plain" },
      { reason: "invalid", type: "orcpub.dnd.e5/spells", key: "zap", name: "Zap", fields: [{ path: ["level"], reason: "invalid" }] },
      { reason: "not-a-map", type: "orcpub.dnd.e5/races" },
      { reason: "unknown-type", type: "orcpub.dnd.e5/hats" },
    ]);
  });

  it.each(["text", 3, ["x"], { "~#set": [] }])("refuses %j, which is not a map", (custom) => {
    expect(checkCustom(custom)).toEqual({ custom: undefined, problems: [{ reason: "not-a-map" }] });
  });

  // The engine finds these by the key of the name and by the stored key (ORC-402).
  it.each([
    ["backgrounds", {}],
    ["subraces", { "~:race": "~:elf" }],
    ["subclasses", { "~:class": "~:monk" }],
    ["invocations", {}],
    ["boons", {}],
  ])("keeps an item of %s whose name gives another key", (type, more) => {
    const custom = { [`~:orcpub.dnd.e5/${type}`]: { "~:old-name": { ...feat("New Name", "old-name"), ...more } } };
    expect(checkCustom(custom)).toEqual({ custom, problems: [] });
  });

  it("keeps an item with no option source of its own, because the character is the source", () => {
    const custom = { [FEATS]: { "~:iron-will": { "~:name": "Iron Will" } } };
    expect(checkCustom(custom)).toEqual({ custom, problems: [] });
  });

  it("the content that is left evaluates, for each fixture as custom content", () => {
    for (const file of FIXTURES) {
      for (const plugin of Object.values(parseOrcbrew(read(file)).data ?? {})) {
        const { custom } = checkCustom(plugin);
        const characterCustom = custom && ({ format: "orcbrew", name: "Custom", plugin: custom } as const);
        expect(() => evaluate({ selections: [] }, { rules: "2014", characterCustom })).not.toThrow();
      }
    }
  });
});
