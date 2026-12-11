// Loading a pack for the engine: after the schema, the converter checks the
// rules of each record, and a bad record loses its effects or is dropped
// with an issue, so that the pack still loads.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { build } from "../core/build.ts";
import { selection } from "../core/template.ts";
import examplePack from "../format/fixtures/example-pack.json" with { type: "json" };
import { base } from "./base-rules.ts";
import { HOOKS } from "./hooks/index.ts";
import { loadContentPack } from "./packs.ts";
import { featOption } from "./records.ts";
import { testPackEnvelope } from "./testing.ts";

const homebrew = testPackEnvelope("hb");
const feat = (key: string, effects: unknown[]) => ({
  key,
  name: key,
  category: "general",
  repeatable: true,
  traits: [{ key: "benefit", name: "Benefit", text: "A benefit." }],
  effects,
});

describe("loadContentPack", () => {
  it("loads the example pack with no issue", () => {
    expect(loadContentPack(examplePack).issues).toEqual([]);
  });

  it("drops the effects of a record whose rules do not convert, and keeps its display layer", () => {
    const { pack, issues } = loadContentPack({
      ...homebrew,
      feats: [
        feat("good", [{ add: "speed", value: 5 }]),
        feat("no-value", [{ add: "hitPoints", value: 1 }]),
        feat("wrong-kind", [{ add: "speed", value: { read: "creatureType" } }]),
        feat("loop", [{ grantFeat: "hb:loop" }]),
        feat("bad-uses", [{ uses: { trait: "nothing", amount: 1, recover: [{ on: "long-rest", amount: "all" }] } }]),
      ],
    });
    expect(issues).toEqual([
      {
        path: ["feats", 1, "effects", 0, "add"],
        message: '"hitPoints" is not a sheet value, so the record loads without its effects',
        dropped: "effects",
      },
      {
        path: ["feats", 2, "effects", 0, "value"],
        message: "the value is a string, not a number, so the record loads without its effects",
        dropped: "effects",
      },
      {
        path: ["feats", 3, "effects", 0, "grantFeat"],
        message: "the feats grant each other in a loop: hb:loop > hb:loop, so the record loads without its effects",
        dropped: "effects",
      },
      {
        path: ["feats", 4, "effects", 0, "uses", "trait"],
        message: 'the record has no trait "nothing", so the record loads without its effects',
        dropped: "effects",
      },
    ]);
    expect(pack?.feats.map((f) => [f.key, f.effects?.length ?? 0, f.traits?.length])).toEqual([
      ["good", 1, 1],
      ["no-value", 0, 1],
      ["wrong-kind", 0, 1],
      ["loop", 0, 1],
      ["bad-uses", 0, 1],
    ]);
  });

  it("keeps a record that grants a bad feat once the bad feat has lost its effects", () => {
    const { pack, issues } = loadContentPack({
      ...homebrew,
      feats: [feat("grants", [{ grantFeat: "hb:bad" }]), feat("bad", [{ add: "languages", value: 1 }])],
    });
    expect(issues.map((issue) => issue.path.join("."))).toEqual(["feats.1.effects.0.add"]);
    expect(pack?.feats[0].effects).toHaveLength(1);
  });

  it("resolves the references of a homebrew pack in the packs that it gets", () => {
    const background = { ...examplePack.backgrounds[0], key: "gladiator", name: "Gladiator", feat: "srd52:alert", tool: "srd52:dice" };
    const srd = loadContentPack(examplePack).pack;
    if (!srd) throw new Error("The example pack does not load");
    expect(loadContentPack({ ...homebrew, backgrounds: [background] }, { packs: [srd] }).issues).toEqual([]);

    // Without the built-in pack, the Origin feat is not loaded. The field is not an effect, so the record is dropped.
    const alone = loadContentPack({ ...homebrew, backgrounds: [background] });
    expect(alone.issues).toEqual([
      { path: ["backgrounds", 0, "feat"], message: 'no feat "srd52:alert" is loaded, so the record does not load', dropped: "record" },
    ]);
    expect(alone.pack?.backgrounds).toEqual([]);
  });

  it("gives the index of the record in the file when the loader dropped a record before it", () => {
    const { issues } = loadContentPack({ ...homebrew, feats: [{ ...feat("x", []), key: "Not A Key" }, feat("bad", [{ add: "nope", value: 1 }])] });
    expect(issues.map((issue) => [issue.path.join("."), issue.dropped])).toEqual([
      ["feats.0.key", "record"],
      ["feats.1.effects.0.add", "effects"],
    ]);
  });

  it("refuses uses that an option of a selection gives", () => {
    const option = { key: "o1", name: "O1", effects: [{ uses: { trait: "benefit", amount: 3, recover: [{ on: "long-rest", amount: "all" }] } }] };
    const { issues } = loadContentPack({ ...homebrew, feats: [feat("choice", [{ selection: { key: "pick", name: "Pick", choose: 1, from: [option] } }])] });
    expect(issues.map((issue) => issue.path.join("."))).toEqual(["feats.0.effects.0.selection.from.0.effects.0.uses"]);
    expect(issues[0].message).toBe("an option of a selection cannot give uses to a trait, so the record loads without its effects");
  });

  it("reports a reference that does not resolve, and keeps the record", () => {
    const spell = { ...examplePack.spells[0], key: "flare", classes: ["hb:nobody"] };
    const { pack, issues } = loadContentPack({ ...homebrew, spells: [spell] });
    expect(issues).toEqual([{ path: ["spells", 0, "classes", 0], message: '"hb:nobody" is not a record of classes in "hb"', dropped: "none" }]);
    expect(pack?.spells).toHaveLength(1);
  });

  it("reports bad read.entry and has.item references and rejects invalid skill keys", () => {
    const srd = loadContentPack(examplePack).pack;
    if (!srd) throw new Error("The example pack does not load");
    const { pack, issues } = loadContentPack(
      {
        ...homebrew,
        backgrounds: [{ ...examplePack.backgrounds[0], key: "bad-bg", skills: ["athletics", "flying"] }],
        feats: [
          {
            ...feat("bad-refs", [{ add: "speed", value: { read: "classLevels", entry: "srd52:nobody" } }]),
            prerequisites: [{ label: "Missing trait", test: { has: "features", item: "srd52:dwarf/missing-trait" } }],
          },
        ],
      },
      { packs: [srd] },
    );
    expect(pack?.backgrounds).toEqual([]);
    expect(pack?.feats).toHaveLength(1);
    expect(issues).toEqual([
      expect.objectContaining({ path: ["backgrounds", 0, "skills", 1], dropped: "record" }),
      {
        path: ["feats", 0, "effects", 0, "value", "entry"],
        message: '"srd52:nobody" is not a record of classes in "srd52"',
        dropped: "none",
      },
      {
        path: ["feats", 0, "prerequisites", 0, "test", "item"],
        message: '"srd52:dwarf/missing-trait" names no feature or trait "missing-trait" on "srd52:dwarf"',
        dropped: "none",
      },
    ]);
  });

  it("matches runtime description feature keys for feats with punctuation and allows non-class spellcastingAbilities entries", () => {
    const srd = loadContentPack(examplePack).pack;
    if (!srd) throw new Error("The example pack does not load");
    const { pack, issues } = loadContentPack(
      {
        ...homebrew,
        feats: [
          {
            key: "boon-2024",
            name: "Boon (2024)",
            category: "general",
            repeatable: false,
            description: "A boon with punctuation in its name.",
          },
          {
            ...feat("uses-both", [{ set: "darkvision", value: 60, when: { equals: [{ read: "spellcastingAbilities", entry: "srd52:dwarf" }, "wis"] } }]),
            prerequisites: [{ label: "Has Boon (2024)", test: { has: "features", item: "hb:boon-2024/boon-2024" } }],
          },
        ],
      },
      { packs: [srd] },
    );
    expect(issues).toEqual([]);
    if (!pack) throw new Error("Expected homebrew pack to load");
    const option = featOption({ packs: [srd, pack] }, "hb:boon-2024", pack.feats[0]);
    const built = build(
      { selections: [{ key: "feat", option: { key: "hb:boon-2024" } }] },
      { base, selections: [selection({ name: "Feat", options: [option] })] },
    );
    expect(built.features.map((f) => f.key)).toEqual(["hb:boon-2024/boon-2024"]);
  });

  it("documents every registered hook in docs/design/2024-content-format.md", () => {
    const doc = readFileSync(join(import.meta.dirname, "../../../../docs/design/2024-content-format.md"), "utf8");
    const start = doc.indexOf("The real hooks:");
    const end = doc.indexOf("The rules of the `spellcasting` hook", start);
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const table = doc.slice(start, end);
    const documented = [...table.matchAll(/^\| `([a-z0-9-]+)` /gm)].map((match) => match[1]).sort();
    expect(documented).toEqual([...HOOKS.keys()].sort());
  });
});
