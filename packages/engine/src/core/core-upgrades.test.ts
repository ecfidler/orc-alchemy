// Unit tests for ORC-538 generic core upgrades:
// availability, grant provenance, merged ref pools, cascade cleanup,
// previewChange, tree helpers, and generic custom content helpers.

import { describe, expect, it } from "vitest";
import { describePrereqFailure, describeSelections } from "./availability.ts";
import { availableSelections, build, buildWithContributions } from "./build.ts";
import { pruneCharacterCustom, resolveByPrecedence } from "./custom.ts";
import { optionsAt, picksUnder, remapOption, removeOption, restoreOption, type StrictEntity } from "./entity.ts";
import { modifiersFor } from "./modifiers.ts";
import { cascadeCleanup, cleanupStart, deselect, previewChange, select } from "./mutations.ts";
import { option, type Prereq, selection, type Template } from "./template.ts";

interface Ship {
  thrust: number;
  tier: number;
  hull: string;
  crew: readonly string[];
  signals: readonly string[];
  modules: readonly string[];
  beacons: readonly string[];
  notes: readonly string[];
}

const s = modifiersFor<Ship>();
const baseShip: Ship = { thrust: 10, tier: 1, hull: "", crew: [], signals: [], modules: [], beacons: [], notes: [] };

describe("describeSelections and structured prerequisites", () => {
  it("returns an empty array with no custom placeholder when zero selections are open", () => {
    const gated: Template<Ship> = {
      base: baseShip,
      selections: [selection({ name: "Locked Bay", prereq: (b) => b.tier >= 5, options: [option({ name: "Cargo Pod" })] })],
    };
    const emptyTpl: Template<Ship> = { base: baseShip, selections: [] };
    const entity: StrictEntity<Ship> = { selections: [] };

    expect(describeSelections(entity, build(entity, gated), gated)).toEqual([]);
    expect(describeSelections(entity, build(entity, emptyTpl), emptyTpl)).toEqual([]);
  });

  it("reports available, hidden, and structured unmetPrereqs across static, dynamic, and fallback prereqs", () => {
    const thrustPrereq: Prereq<Ship> = { label: "Thrust 13", canChoose: (b) => b.thrust >= 13, failure: { code: "stat-min", stat: "thrust", minimum: 13 } };
    const tierCapPrereq: Prereq<Ship> = {
      label: "Below tier 20",
      canChoose: (b) => b.tier < 20,
      failure: (b) => ({ code: "max-tier", label: `Tier ${b.tier} reaches cap 20`, maxLevel: 20 }),
    };
    const classifiedPrereq: Prereq<Ship> = { label: "Classified bay", canChoose: () => false, hideIfFail: true };

    const tpl: Template<Ship> = {
      base: { ...baseShip, thrust: 12, tier: 20 },
      selections: [
        selection({
          name: "Rigging",
          help: "Pick a rigging profile",
          order: 2,
          kind: "rigging",
          tags: ["core", "rigging"],
          options: [
            option({ name: "Heavy Frame", help: "Needs extra thrust", order: 2, prereqs: [thrustPrereq] }),
            option({ name: "Light Frame", order: 1 }),
            option({ name: "Overdrive", prereqs: [tierCapPrereq] }),
            option({ name: "Stealth Bay", prereqs: [classifiedPrereq] }),
          ],
        }),
      ],
    };

    const entity: StrictEntity<Ship> = { selections: [] };
    const built = build(entity, tpl);
    const [sel] = describeSelections(entity, built, tpl);

    expect(sel).toMatchObject({ kind: "rigging", help: "Pick a rigging profile", order: 2, tags: ["core", "rigging"] });
    expect(sel.sources).toEqual([{ path: ["rigging"], name: "Rigging", min: 1, max: 1 }]);
    expect(sel.options.map((o) => o.key)).toEqual(["light-frame", "heavy-frame", "overdrive", "stealth-bay"]);

    const byKey = new Map(sel.options.map((o) => [o.key, o]));
    expect(byKey.get("light-frame")).toMatchObject({ available: true, hidden: false, unmetPrereqs: [], order: 1 });
    expect(byKey.get("heavy-frame")).toMatchObject({
      available: false,
      hidden: false,
      help: "Needs extra thrust",
      order: 2,
      unmetPrereqs: [{ code: "stat-min", label: "Thrust 13", stat: "thrust", minimum: 13 }],
    });
    expect(byKey.get("overdrive")).toMatchObject({
      available: false,
      hidden: false,
      unmetPrereqs: [{ code: "max-tier", label: "Tier 20 reaches cap 20", maxLevel: 20 }],
    });
    expect(byKey.get("stealth-bay")).toMatchObject({
      available: false,
      hidden: true,
      unmetPrereqs: [{ code: "prerequisite", label: "Classified bay" }],
    });
    expect(describePrereqFailure(classifiedPrereq, built)).toEqual({ code: "prerequisite", label: "Classified bay" });
  });

  it("evaluates single-select replacement options against the entity with that selection cleared", () => {
    const tpl: Template<Ship> = {
      base: baseShip,
      selections: [
        selection({
          name: "Hull",
          options: [
            option({ name: "Steel", modifiers: [s.set("hull", "steel")] }),
            option({
              name: "Reinforced Steel",
              modifiers: [s.set("hull", "reinforced")],
              prereqs: [{ label: "Requires Steel", canChoose: (b) => b.hull === "steel", failure: { code: "missing-hull", required: "steel" } }],
            }),
            option({ name: "Timber", modifiers: [s.set("hull", "timber")], prereqs: [{ label: "No hull fitted", canChoose: (b) => b.hull === "" }] }),
          ],
        }),
      ],
    };

    const withSteel: StrictEntity<Ship> = { selections: [{ key: "hull", option: { key: "steel" } }] };
    const [sel] = describeSelections(withSteel, build(withSteel, tpl), tpl);
    const byKey = new Map(sel.options.map((o) => [o.key, o]));

    expect(byKey.get("steel")?.available).toBe(true);
    expect(byKey.get("reinforced-steel")?.available).toBe(false);
    expect(byKey.get("reinforced-steel")?.unmetPrereqs).toEqual([{ code: "missing-hull", label: "Requires Steel", required: "steel" }]);
    expect(byKey.get("timber")?.available).toBe(true);
  });

  it("uses stillValid for chosen multiselect options and canChoose for unchosen ones", () => {
    const onceOnly: Prereq<Ship> = {
      label: "Install once",
      canChoose: (b) => !b.modules.includes("radar"),
      stillValid: (b) => b.modules.filter((m) => m === "radar").length <= 1,
      failure: { code: "duplicate-module", required: "radar" },
    };
    const tpl: Template<Ship> = {
      base: baseShip,
      selections: [
        selection({
          name: "Modules",
          min: 0,
          max: 3,
          multiselect: true,
          tags: ["module"],
          options: [
            option({ name: "Radar", modifiers: [s.push("modules", "radar")], prereqs: [onceOnly] }),
            option({ name: "Sonar", modifiers: [s.push("modules", "sonar")] }),
          ],
        }),
      ],
    };

    const installedRadar: StrictEntity<Ship> = { selections: [{ key: "modules", options: [{ key: "radar" }] }] };
    const [sel] = describeSelections(installedRadar, build(installedRadar, tpl), tpl);
    expect(sel.kind).toBe("module");
    expect(sel.options.find((o) => o.key === "radar")?.available).toBe(true);
    expect(sel.options.find((o) => o.key === "sonar")?.available).toBe(true);
  });

  it("merges ref pools with sources, deduplicated tags, first kind, and deterministic option order", () => {
    const tpl: Template<Ship> = {
      base: baseShip,
      selections: [
        selection({
          name: "Primary Beacons",
          ref: ["beacons"],
          min: 1,
          max: 1,
          tags: ["beacon", "nav"],
          options: [option({ name: "Flare", spellLevel: 3 }), option({ name: "Alpha Pulse", spellLevel: 0 }), option({ name: "Dock Ping", spellLevel: 1 })],
        }),
        selection({
          name: "Aux Beacons",
          ref: ["beacons"],
          min: 0,
          max: 1,
          kind: "beacon",
          tags: ["nav", "aux"],
          options: [
            option({ name: "Chirp", spellLevel: 0 }),
            option({ name: "Pinned Relay", order: 1, spellLevel: 5 }),
            option({ name: "Unranked Beacon" }),
            option({ name: "Dock Ping", spellLevel: 1 }),
          ],
        }),
      ],
    };

    const entity: StrictEntity<Ship> = { selections: [] };
    const built = build(entity, tpl);
    const expectedSources = [
      { path: ["primary-beacons"], name: "Primary Beacons", min: 1, max: 1 },
      { path: ["aux-beacons"], name: "Aux Beacons", min: 0, max: 1 },
    ];
    expect(availableSelections(entity, built, tpl)[0].sources).toEqual(expectedSources);

    const [described] = describeSelections(entity, built, tpl);
    expect(described).toMatchObject({ kind: "beacon", tags: ["beacon", "nav", "aux"], min: 1, max: 2, sources: expectedSources });
    expect(described.options.map((o) => ({ key: o.key, spellLevel: o.spellLevel }))).toEqual([
      { key: "pinned-relay", spellLevel: 5 },
      { key: "alpha-pulse", spellLevel: 0 },
      { key: "chirp", spellLevel: 0 },
      { key: "dock-ping", spellLevel: 1 },
      { key: "flare", spellLevel: 3 },
      { key: "unranked-beacon", spellLevel: undefined },
    ]);
  });
});

describe("grant provenance in contributions", () => {
  it("merges option and modifier grants, fills choicePath, and preserves duplicate grants", () => {
    const tpl: Template<Ship> = {
      base: baseShip,
      modifiers: [s.push("notes", "base-spec", { name: "Base Spec", grant: { layer: "built-in", recordType: "spec", recordKey: "core", grantMode: "fixed" } })],
      selections: [
        selection({
          name: "Charter",
          options: [
            option({
              name: "Custom Courier",
              grant: { layer: "characterCustom", recordType: "charters", recordKey: "custom-courier", featureName: "Courier Crew", grantMode: "fixed" },
              modifiers: [s.push("crew", "navigator", { grant: { layer: "characterCustom", grantKey: "crew:navigator" } })],
            }),
          ],
        }),
        selection({
          name: "Bridge Roles",
          multiselect: true,
          max: 2,
          options: [
            option({
              name: "Navigator",
              grant: { layer: "pack", packId: "dockyard-1", recordType: "hulls", recordKey: "frigate", grantKey: "crew:navigator", grantMode: "picked" },
              modifiers: [s.push("crew", "navigator")],
            }),
          ],
        }),
      ],
    };

    const entity: StrictEntity<Ship> = {
      selections: [
        { key: "charter", option: { key: "custom-courier" } },
        { key: "bridge-roles", options: [{ key: "navigator" }] },
      ],
    };

    const { built, contributions } = buildWithContributions(entity, tpl);
    expect(built.crew).toEqual(["navigator", "navigator"]);
    expect(contributions.notes?.[0].grant).toEqual({
      layer: "built-in",
      recordType: "spec",
      recordKey: "core",
      grantMode: "fixed",
      choicePath: [],
    });
    expect(contributions.crew?.map((c) => c.grant)).toEqual([
      {
        layer: "characterCustom",
        recordType: "charters",
        recordKey: "custom-courier",
        featureName: "Courier Crew",
        grantMode: "fixed",
        grantKey: "crew:navigator",
        choicePath: ["charter", "custom-courier"],
      },
      {
        layer: "pack",
        packId: "dockyard-1",
        recordType: "hulls",
        recordKey: "frigate",
        grantKey: "crew:navigator",
        grantMode: "picked",
        choicePath: ["bridge-roles", "navigator"],
      },
    ]);
  });
});

describe("cascadeCleanup and previewChange", () => {
  const signalPool = (name: string, optionsList = ["Morse", "Flare", "Horn"]) =>
    selection<Ship>({
      name,
      ref: ["signals"],
      min: 1,
      max: 1,
      options: optionsList.map((sig) => option<Ship>({ name: sig, modifiers: [s.push("signals", sig.toLowerCase())] })),
    });

  const cascadeTemplate: Template<Ship> = {
    base: baseShip,
    selections: [
      selection({
        name: "Frame",
        options: [
          option({ name: "Sloop", selections: [signalPool("Sloop Signal")] }),
          option({
            name: "Cutter",
            grant: { layer: "built-in", recordType: "frames", recordKey: "cutter", featureName: "Cutter Watch", grantKey: "crew:lookout", grantMode: "fixed" },
            modifiers: [s.push("crew", "lookout")],
            selections: [signalPool("Cutter Signal", ["Morse", "Beacon"])],
          }),
          option({ name: "Barge" }),
        ],
      }),
      selection({
        name: "Upgrades",
        min: 0,
        max: 2,
        multiselect: true,
        options: [option({ name: "Relay Mast", selections: [signalPool("Relay Signal")] }), option({ name: "Keel Plate" })],
      }),
      selection({
        name: "Crew Picks",
        min: 0,
        max: 2,
        multiselect: true,
        options: [
          option({
            name: "Lookout",
            grant: { layer: "built-in", recordType: "hulls", recordKey: "frigate", grantKey: "crew:lookout", grantMode: "picked" },
            modifiers: [s.push("crew", "lookout")],
          }),
          option({
            name: "Engineer",
            grant: { layer: "built-in", recordType: "hulls", recordKey: "frigate", grantKey: "crew:engineer", grantMode: "picked" },
            modifiers: [s.push("crew", "engineer")],
          }),
        ],
      }),
      selection({
        name: "Doctrine",
        min: 0,
        max: 1,
        options: [
          option({
            name: "Escort Bundle",
            modifiers: [
              s.push("crew", "lookout", { grant: { layer: "built-in", grantKey: "crew:lookout", grantMode: "picked" } }),
              s.push("modules", "heavy-shield", { grant: { layer: "built-in", grantKey: "module:heavy-shield", grantMode: "picked" } }),
            ],
          }),
          option({
            name: "Nested Bundle",
            modifiers: [s.push("crew", "lookout", { grant: { layer: "built-in", grantKey: "crew:lookout", grantMode: "picked" } })],
            selections: [selection({ name: "Sub-Option", min: 0, max: 1, options: [option({ name: "Anchor" })] })],
          }),
        ],
      }),
    ],
  };

  it("trims over-max ref picks on deselect and clears orphaned ref pools on select", () => {
    let entity: StrictEntity<Ship> = { selections: [] };
    entity = select(cascadeTemplate, entity, ["frame"], "sloop");
    entity = select(cascadeTemplate, entity, ["upgrades"], "relay-mast");
    entity = select(cascadeTemplate, entity, ["signals"], "morse");
    entity = select(cascadeTemplate, entity, ["signals"], "flare");
    expect(optionsAt(entity, ["signals"]).map((o) => o.key)).toEqual(["morse", "flare"]);

    const trimmed = deselect(cascadeTemplate, entity, ["upgrades"], "relay-mast");
    expect(optionsAt(trimmed, ["signals"]).map((o) => o.key)).toEqual(["morse"]);

    const orphaned = select(cascadeTemplate, trimmed, ["frame"], "barge");
    expect(optionsAt(orphaned, ["signals"])).toEqual([]);
  });

  it("drops invalid ref picks when pool options shrink", () => {
    let entity: StrictEntity<Ship> = { selections: [] };
    entity = select(cascadeTemplate, entity, ["frame"], "sloop");
    entity = select(cascadeTemplate, entity, ["signals"], "horn");
    const switched = select(cascadeTemplate, entity, ["frame"], "cutter");
    expect(optionsAt(switched, ["signals"])).toEqual([]);
  });

  it("clears single colliding picked grants while preserving multi-grant bundles and options with nested picks", () => {
    let entity: StrictEntity<Ship> = { selections: [] };
    entity = select(cascadeTemplate, entity, ["frame"], "sloop");
    entity = select(cascadeTemplate, entity, ["crew-picks"], "lookout");
    entity = select(cascadeTemplate, entity, ["crew-picks"], "engineer");
    entity = select(cascadeTemplate, entity, ["doctrine"], "escort-bundle");

    // Cutter grants fixed crew:lookout: single picked lookout is cleared, multi-grant escort-bundle stays intact.
    const withCutter = select(cascadeTemplate, entity, ["frame"], "cutter");
    expect(optionsAt(withCutter, ["crew-picks"]).map((o) => o.key)).toEqual(["engineer"]);
    expect(optionsAt(withCutter, ["doctrine"]).map((o) => o.key)).toEqual(["escort-bundle"]);
    expect(build(withCutter, cascadeTemplate).modules).toEqual(["heavy-shield"]);

    // An option with a nested child selection also stays intact when its grant collides.
    let nested: StrictEntity<Ship> = { selections: [] };
    nested = select(cascadeTemplate, nested, ["frame"], "sloop");
    nested = select(cascadeTemplate, nested, ["doctrine"], "nested-bundle");
    nested = select(cascadeTemplate, nested, ["doctrine", "nested-bundle", "sub-option"], "anchor");
    expect(optionsAt(select(cascadeTemplate, nested, ["frame"], "cutter"), ["doctrine"]).map((o) => o.key)).toEqual(["nested-bundle"]);

    // A build keeps raw duplicate picks. cascadeCleanup clears them only when the change made them.
    const rawDuplicate: StrictEntity<Ship> = {
      selections: [
        { key: "frame", option: { key: "cutter" } },
        { key: "crew-picks", options: [{ key: "lookout" }] },
      ],
    };
    expect(buildWithContributions(rawDuplicate, cascadeTemplate).contributions.crew).toHaveLength(2);
    const cleaned = (before: StrictEntity<Ship>) => cascadeCleanup(cascadeTemplate, cleanupStart(cascadeTemplate, before), rawDuplicate, ["frame", "cutter"]);
    expect(optionsAt(cleaned({ selections: rawDuplicate.selections.slice(1) }), ["crew-picks"])).toEqual([]);
    expect(cleaned(rawDuplicate)).toEqual(rawDuplicate);
  });

  it("previewChange reports removed nested and cascaded picks in one pass and returns empty when none removed", () => {
    let entity: StrictEntity<Ship> = { selections: [] };
    entity = select(cascadeTemplate, entity, ["frame"], "sloop");
    entity = select(cascadeTemplate, entity, ["upgrades"], "relay-mast");
    entity = select(cascadeTemplate, entity, ["signals"], "morse");
    entity = select(cascadeTemplate, entity, ["signals"], "flare");
    entity = select(cascadeTemplate, entity, ["crew-picks"], "lookout");

    let calls = 0;
    const preview = previewChange(cascadeTemplate, entity, (current) => {
      calls += 1;
      return select(cascadeTemplate, current, ["frame"], "barge");
    });
    expect(calls).toBe(1);
    expect(preview.removedPicks).toEqual([
      { path: ["frame", "sloop"], selectionPath: ["frame"], optionKey: "sloop", selectionName: "Frame", optionName: "Sloop" },
      { path: ["signals", "flare"], selectionPath: ["signals"], optionKey: "flare", selectionName: "Sloop Signal", optionName: "Flare" },
    ]);
    expect(optionsAt(preview.nextEntity, ["frame"]).map((o) => o.key)).toEqual(["barge"]);
    expect(optionsAt(preview.nextEntity, ["signals"]).map((o) => o.key)).toEqual(["morse"]);

    const noRemoval = previewChange(cascadeTemplate, entity, (current) => select(cascadeTemplate, current, ["upgrades"], "keel-plate"));
    expect(noRemoval.removedPicks).toEqual([]);
    expect(optionsAt(noRemoval.nextEntity, ["upgrades"]).map((o) => o.key)).toEqual(["relay-mast", "keel-plate"]);
  });
});

describe("tree helpers: remapOption, removeOption, restoreOption, picksUnder", () => {
  const sample: StrictEntity = {
    selections: [
      {
        key: "hull",
        options: [
          {
            key: "frigate",
            value: 3,
            selections: [
              { key: "rig", option: { key: "square" } },
              { key: "crew", options: [{ key: "navigator" }, { key: "lookout" }] },
            ],
          },
          { key: "corvette" },
        ],
      },
      { key: "frame", option: { key: "timber", selections: [{ key: "subframe", option: { key: "oak" } }] } },
    ],
  };

  it("remapOption renames options in place while preserving value and nested selections", () => {
    const renamed = remapOption(sample, ["hull"], "frigate", "cruiser");
    expect(optionsAt(renamed, ["hull"]).map((o) => o.key)).toEqual(["cruiser", "corvette"]);
    expect(picksUnder(renamed, ["hull", "cruiser"])).toEqual([
      { path: ["hull", "cruiser"], value: 3 },
      { path: ["hull", "cruiser", "rig", "square"] },
      { path: ["hull", "cruiser", "crew", "navigator"] },
      { path: ["hull", "cruiser", "crew", "lookout"] },
    ]);
    expect(picksUnder(renamed, ["hull", "frigate"])).toEqual([]);
    expect(remapOption(sample, ["hull"], "frigate", "frigate")).toBe(sample);
    expect(remapOption(sample, ["hull"], "barge", "cruiser")).toBe(sample);
  });

  it("removeOption removes options and prunes empty selection containers", () => {
    const afterOne = removeOption(sample, ["frame", "timber", "subframe"], "oak");
    expect(optionsAt(afterOne, ["frame", "timber", "subframe"])).toEqual([]);
    expect(afterOne.selections[1].option).toEqual({ key: "timber" });

    const afterCrew = removeOption(sample, ["hull", "frigate", "crew"], "navigator");
    expect(optionsAt(afterCrew, ["hull", "frigate", "crew"]).map((o) => o.key)).toEqual(["lookout"]);
    expect(removeOption(sample, ["hull", "frigate", "crew"], "cook")).toBe(sample);
    expect(removeOption(sample, ["missing"], "x")).toBe(sample);
  });

  it("restoreOption puts an option and its selection back at their places, and keeps the options that came since", () => {
    const without = removeOption(sample, ["hull"], "frigate");
    expect(restoreOption(without, sample, ["hull"], "frigate")).toEqual(sample);
    // The selection went with its last option, and came back after the others with a new one.
    const crew = ["hull", "frigate", "crew"];
    const last: StrictEntity = { selections: [...removeOption(without, ["hull"], "corvette").selections, { key: "hull", options: [{ key: "barge" }] }] };
    const back = restoreOption(last, sample, ["hull"], "frigate");
    expect(back.selections.map((s) => s.key)).toEqual(["hull", "frame"]);
    expect(optionsAt(back, ["hull"]).map((o) => o.key)).toEqual(["frigate", "barge"]);
    expect(optionsAt(back, crew).map((o) => o.key)).toEqual(["navigator", "lookout"]);
    expect(restoreOption(removeOption(sample, crew, "navigator"), sample, crew, "navigator")).toEqual(sample);
    expect(restoreOption(removeOption(sample, ["frame"], "timber"), sample, ["frame"], "timber")).toEqual(sample);
    expect(restoreOption(without, sample, ["hull"], "barge")).toBe(without);
    expect(restoreOption(without, sample, crew, "navigator")).toBe(without);
  });
});

describe("generic custom content helpers", () => {
  it("pruneCharacterCustom supports keyedByNameTypes, metadataKeys, and preserveEmptyArrays", () => {
    const entity: StrictEntity = {
      selections: [
        { key: "hull", option: { key: "custom:sky-sloop", selections: [{ key: "subframe", option: { key: "star-keel" } }] } },
        { key: "charter", option: { key: "port-runner" } },
      ],
    };

    const keyedByNameTypes = new Set(["charters", "subframes"]);
    const store = {
      hulls: [
        { key: "sky-sloop", name: "Sky Sloop" },
        { key: "iron-barge", name: "Iron Barge" },
      ],
      charters: { ch_1: { name: "Port Runner" }, ch_2: { name: "Drydock Clerk" } },
      subframes: [{ key: "sf_99", name: "Star-Keel" }],
      unusedBucket: [{ key: "u_1", name: "Unused" }],
    };

    const pruned = pruneCharacterCustom(entity, store, { keyedByNameTypes });
    expect(pruned).toEqual({
      hulls: [{ key: "sky-sloop", name: "Sky Sloop" }],
      charters: { ch_1: { name: "Port Runner" } },
      subframes: [{ key: "sf_99", name: "Star-Keel" }],
    });
    expect(pruneCharacterCustom(entity, pruned, { keyedByNameTypes })).toBe(pruned);

    const envelope = {
      format: "ship-pack",
      pack: { id: "custom" },
      hulls: [
        { key: "sky-sloop", name: "Sky Sloop" },
        { key: "iron-barge", name: "Iron Barge" },
      ],
      modules: [{ key: "unused-mod", name: "Unused Mod" }],
      beacons: [],
    };
    const packOpts = { metadataKeys: new Set(["format", "pack"]), preserveEmptyArrays: true };
    const prunedPack = pruneCharacterCustom(entity, envelope, packOpts);
    expect(prunedPack).toEqual({
      format: "ship-pack",
      pack: { id: "custom" },
      hulls: [{ key: "sky-sloop", name: "Sky Sloop" }],
      modules: [],
      beacons: [],
    });
    expect(pruneCharacterCustom(entity, prunedPack, packOpts)).toBe(prunedPack);

    const emptyEntity: StrictEntity = { selections: [] };
    expect(pruneCharacterCustom(emptyEntity, store, { keyedByNameTypes })).toBeUndefined();
    expect(pruneCharacterCustom(emptyEntity, envelope, packOpts)).toBeUndefined();
    expect(pruneCharacterCustom(entity, undefined)).toBeUndefined();
  });

  it("resolveByPrecedence prefers characterCustom > last defined userPack > builtIn", () => {
    expect(resolveByPrecedence({ characterCustom: "custom-val", userPacks: ["pack-0", "pack-1"], builtIn: "core-val" })).toEqual({
      value: "custom-val",
      layer: "characterCustom",
    });
    expect(resolveByPrecedence({ userPacks: ["pack-0", "pack-1", undefined], builtIn: "core-val" })).toEqual({
      value: "pack-1",
      layer: "pack",
      packIndex: 1,
    });
    expect(resolveByPrecedence({ userPacks: [undefined], builtIn: "core-val" })).toEqual({ value: "core-val", layer: "built-in" });
    expect(resolveByPrecedence({})).toBeUndefined();
  });
});

describe("allowDuplicates multiselect picks", () => {
  it("allows picking the same option up to max, keeps it available below max, and deselects one copy at a time", () => {
    const tpl: Template<Ship> = {
      base: baseShip,
      selections: [
        selection({
          name: "Boosters",
          min: 2,
          max: 2,
          multiselect: true,
          allowDuplicates: true,
          options: [option({ name: "Thruster", modifiers: [s.add("thrust", 1)] }), option({ name: "Shield" })],
        }),
      ],
    };

    let entity: StrictEntity<Ship> = { selections: [] };
    entity = select(tpl, entity, ["boosters"], "thruster");
    const afterFirst = describeSelections(entity, build(entity, tpl), tpl)[0];
    expect(afterFirst.allowDuplicates).toBe(true);
    expect(afterFirst.remaining).toBe(1);
    expect(afterFirst.options.find((o) => o.key === "thruster")?.available).toBe(true);

    entity = select(tpl, entity, ["boosters"], "thruster");
    expect(optionsAt(entity, ["boosters"]).map((o) => o.key)).toEqual(["thruster", "thruster"]);
    expect(build(entity, tpl).thrust).toBe(12);
    expect(() => select(tpl, entity, ["boosters"], "thruster")).toThrow(/maximum of 2/);

    const afterDeselect = deselect(tpl, entity, ["boosters"], "thruster");
    expect(optionsAt(afterDeselect, ["boosters"]).map((o) => o.key)).toEqual(["thruster"]);
    expect(build(afterDeselect, tpl).thrust).toBe(11);
  });
});
