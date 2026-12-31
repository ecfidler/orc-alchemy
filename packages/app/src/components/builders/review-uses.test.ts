// The rows of the Review uses page (ORC-207): which features of a pack it
// lists, and the item that Save makes from the choices of its rows.

import { itemAt } from "@orc-alchemy/engine/2014/stored";
import { beforeAll, expect, test } from "vitest";
import { maps } from "../../engine/content.ts";
import { loadEngine2014, type StoredMap } from "../../engine/engine-2014.ts";
import { NO_CREATURES } from "../../engine/monsters.ts";
import { AMOUNT_KEY, RESOURCES_KEY } from "../../resources/pack-keys.ts";
import { pickCost, withFeatureCost, withPickCost } from "./cost-form.ts";
import type { ItemRecord } from "./fields.tsx";
import { storedResources } from "./resource-form.ts";
import { type ResourceRow, storedUsesText } from "./review-resource-rows.ts";
import {
  levelName,
  pageRows,
  shiftSkipped,
  startChoice,
  suggestedOffer,
  type UsesRow,
  usesCount,
  usesCountText,
  usesRows,
  withChoices,
} from "./review-uses.ts";
import { toResourceRecord } from "./suggested-resources.ts";
import { bigPlugin, REVIEW_ROWS, resourceReviewPlugin, reviewPlugin, WITH_USES } from "./test-review-pack.ts";
import { SUGGESTION_PACK } from "./test-suggestion-pack.ts";
import { suggestedFrequency } from "./uses.ts";

beforeAll(() => loadEngine2014());

const LONG = "~:orcpub.dnd.e5.units/long-rest";
const row = (rows: UsesRow[], name: string) => rows.find((r) => r.name === name)!;

test("the test pack gives one row for each feature with no uses whose text gives uses or a hint, in each item type", () => {
  const rows = usesRows(reviewPlugin());
  expect(rows.map((r) => [r.name, r.uses.kind])).toEqual(REVIEW_ROWS);
  expect(new Set(rows.map((r) => r.one))).toEqual(new Set(["monster", "background", "race", "subrace", "class", "subclass", "feat"]));
  // The ids are all different.
  expect(new Set(rows.map((r) => r.id)).size).toBe(rows.length);
});

test("a feature with uses, and a feature whose text gives no uses, are not listed", () => {
  const names = usesRows(reviewPlugin()).map((r) => r.name);
  expect(names).not.toContain(`Tidecaller ${WITH_USES["~:name"]}`);
  for (const f of SUGGESTION_PACK.filter((f) => f.uses === null)) expect(names).not.toContain(`Tidecaller ${f.name}`);
  // Keen Strike on the feat: "once per turn" is not read.
  expect(names).not.toContain("Tide-Touched Keen Strike");
});

test("a feat is listed: its own row has the path [] and comes before its features", () => {
  const rows = usesRows(reviewPlugin()).filter((r) => r.one === "feat");
  expect(rows.map((r) => [r.featureName, r.path])).toEqual([
    ["Feat", []],
    ["Mist Walk", ["traits", 0]],
  ]);
  expect(rows[0].uses).toMatchObject({ kind: "suggestion", uses: { amount: { kind: "fixed", n: 1 }, unit: "long-rest" } });
  expect(rows[0].type?.value).toBe("~:action");
});

test("a hint row has no suggestion; a suggestion row starts with the frequency that the form's Use this writes", () => {
  const rows = usesRows(reviewPlugin());
  const hint = row(rows, "Tidecaller Old Charm");
  expect(hint.uses.kind).toBe("hint");
  expect(startChoice(hint)).toEqual({ frequency: undefined, type: undefined });
  const song = row(rows, "Tidecaller Song of Courage");
  if (song.uses.kind !== "suggestion") throw new Error("Song of Courage has a suggestion");
  expect(startChoice(song)).toEqual({ frequency: suggestedFrequency(song.uses.uses), type: "~:b-action" });
  expect(startChoice(song).frequency).toEqual({ "~:units": LONG, "~:amount": { "~:ability": "~:cha", "~:min": 1 } });
});

test("a type shows only when the stored type is Other and the form's type list has it", () => {
  const rows = usesRows(reviewPlugin());
  expect(row(rows, "Tidecaller Tidal Surge").type?.value).toBe("~:action");
  expect(row(rows, "Sea Hag Tidal Surge").type?.value).toBe("~:action");
  // A monster has no bonus action.
  expect(row(rows, "Sea Hag Song of Courage").type).toBeNull();
  // The monster form has Reaction (ORC-638).
  const withReaction = reviewPlugin();
  const hag = (withReaction["~:orcpub.dnd.e5/monsters"] as Record<string, Record<string, StoredMap[]>>)["~:sea-hag"];
  hag["~:traits"][0] = { ...hag["~:traits"][0], "~:description": "You can use your reaction to hide. You can use this feature once per short rest." };
  expect(row(usesRows(withReaction), "Sea Hag Tidal Surge").type?.value).toBe("~:reaction");
  // A stored type that is not Other gets no type. A new plugin object each time, as a stored pack is after a change.
  const typed = (type: string) => {
    const plugin = reviewPlugin();
    const race = (plugin["~:orcpub.dnd.e5/races"] as Record<string, Record<string, StoredMap[]>>)["~:tidecaller"];
    race["~:traits"][0] = { ...race["~:traits"][0], "~:type": type };
    return row(usesRows(plugin), "Tidecaller Tidal Surge").type;
  };
  expect(typed("~:reaction")).toBeNull();
  expect(typed("~:other")?.value).toBe("~:action");
});

test("a class feature counts its class's level, named as the class form names it; a subclass feature its class's, named from the class list as the subclass form does", () => {
  const rows = usesRows(reviewPlugin());
  // The class list of the forms (useBuilderChoices): a homebrew class whose name differs from its key.
  const classes = [
    { key: "barbarian", name: "Barbarian" },
    { key: "wavecaller", name: "Caller of Waves (Review Pack)" },
  ];
  expect(levelName(row(rows, "Wavecaller Sure Footing"), classes)).toBe("Wavecaller");
  expect(levelName(row(rows, "Deep Path Warding Hand"), classes)).toBe("Barbarian");
  expect(levelName(row(rows, "Tidecaller Tidal Surge"), classes)).toBeNull();
  // A subclass of the homebrew class gets the name from the list, not from the key.
  const plugin = reviewPlugin() as Record<string, Record<string, StoredMap>>;
  plugin["~:orcpub.dnd.e5/subclasses"]["~:deep-path"]["~:class"] = "~:wavecaller";
  expect(levelName(row(usesRows(plugin), "Deep Path Warding Hand"), classes)).toBe("Caller of Waves (Review Pack)");
  // A class that is not in the list is "Class", as in the subclass form.
  expect(levelName(row(usesRows(plugin), "Deep Path Warding Hand"), [])).toBe("Class");
});

test("the count leaves out the skipped rows", () => {
  const plugin = reviewPlugin();
  const rows = usesRows(plugin);
  expect(usesCount(plugin, [], NO_CREATURES)).toBe(REVIEW_ROWS.length);
  expect(usesCount(plugin, [rows[0].id, rows[1].id, "not a row"], NO_CREATURES)).toBe(REVIEW_ROWS.length - 2);
  expect(usesCountText(1)).toBe("1 feature may have interactivity to set up");
  expect(usesCountText(3)).toBe("3 features may have interactivity to set up");
});

test("withChoices sets :frequency and a changed :type at each path, and keeps every other key", () => {
  const plugin = reviewPlugin();
  const feat = (plugin["~:orcpub.dnd.e5/feats"] as Record<string, StoredMap>)["~:tide-touched"];
  const rows = usesRows(plugin).filter((r) => r.one === "feat");
  const frequency = { "~:units": LONG, "~:amount": 1 };
  const changed = withChoices(feat, [
    { row: rows[0], choice: { frequency, type: "~:action" } },
    { row: rows[1], choice: { frequency: undefined, type: "~:reaction" } },
  ]);
  // The second row has no uses, so it writes nothing, not even its type.
  expect(changed).toEqual({ ...feat, "~:frequency": frequency, "~:type": "~:action" });
  expect(withChoices(feat, [{ row: rows[0], choice: { frequency: undefined, type: "~:action" } }])).toBe(feat);
  // The monster's Other ("") stores no type.
  const monster = (plugin["~:orcpub.dnd.e5/monsters"] as Record<string, Record<string, StoredMap[]>>)["~:sea-hag"];
  const hag = usesRows(plugin).find((r) => r.name === "Sea Hag Tidal Surge")!;
  const withOther = withChoices(monster, [{ row: hag, choice: { frequency, type: "" } }]) as typeof monster;
  expect(withOther["~:traits"][0]).toEqual({ ...monster["~:traits"][0], "~:frequency": frequency });
  expect(withOther["~:traits"][1]).toBe(monster["~:traits"][1]);
});

test("a pack of 1,104 features gives its 224 rows, once for each plugin object", () => {
  const plugin = bigPlugin();
  const rows = usesRows(plugin);
  expect(rows).toHaveLength(224);
  expect(usesRows(plugin)).toBe(rows);
});

// ORC-480: the rows of a resource, an option and a selection, from the text each time.
const TINKER_ROWS = [
  ["resource", "Tinker Steam Engine"],
  ["resource", "Tinker Focus Reserve"],
  ["option", "Tinker Vent"],
  ["option", "Tinker Overdrive"],
  ["option", "Tinker Gear Strike"],
  ["option", "Tinker Focused Strike"],
  ["uses", "Tinker Quick Fix"],
  ["option", "Tinker Quick Fix"],
  ["option", "Tinker Steam Engine: Whistle"],
  ["option", "Tinker Pressure Burst"],
  ["resource", "Tinker Gear Box"],
  ["selection", "Tinker Gadgets"],
  ["resource", "Clockwork Path Cog Reserve"],
  ["option", "Sea Domain Channel Divinity: Call the Deep"],
  ["option", "Sea Domain Wave Blessing"],
  ["option", "Way of the Tide Tide Step"],
];

test("a stored pack gets a row for each resource, option and selection of one cost; an option of a new resource needs its row", () => {
  const plugin = resourceReviewPlugin();
  const rows = pageRows(plugin, NO_CREATURES);
  expect(rows.map((r) => [r.kind, r.name])).toEqual(TINKER_ROWS);
  expect(pageRows(plugin, NO_CREATURES)).toBe(rows);
  expect(usesCount(plugin, [], NO_CREATURES)).toBe(TINKER_ROWS.length);
  // The new ids end with the kind, so an id of a row of plain uses stays as it was.
  expect(new Set(rows.map((r) => r.id)).size).toBe(rows.length);
  expect(JSON.parse(rows[0].id)).toEqual(["orcpub.dnd.e5/classes", "tinker", "traits/0", "Steam Engine", "resource"]);
  expect(JSON.parse(rows[6].id)).toHaveLength(4);
  const byName = (name: string) => rows.find((r) => r.name === name && r.kind !== "uses")!;
  expect(byName("Tinker Vent")).toMatchObject({ needs: rows[0].id });
  expect(byName("Tinker Gadgets")).toMatchObject({ needs: rows[0].id });
  // A spell slot and an SRD resource always exist.
  expect(byName("Tinker Quick Fix")).toMatchObject({ needs: undefined });
  expect(byName("Way of the Tide Tide Step")).toMatchObject({ needs: undefined });
  expect(byName("Tinker Gear Box")).toMatchObject({ line: { resource: { replacesUses: true } } });
  expect(storedUsesText((byName("Tinker Gear Box") as ResourceRow).feature)).toBe("1 use, long rest");
});

test("the offer writes what Save writes for the rows as they start, and leaves out the options of a skipped resource", () => {
  const plugin = resourceReviewPlugin();
  const offer = suggestedOffer(plugin, [], NO_CREATURES);
  expect(offer.counts).toEqual({ uses: 1, resources: 4, options: 12, wildShape: 0, features: 15 });
  const rows = pageRows(plugin, NO_CREATURES);
  const tinker = offer.changes.find((c) => c.key === "~:tinker")!.item;
  // The expected item: the plain use of Quick Fix, the cost of each option, the features of the resources out of
  // :traits (a resource replaces the plain use of Gear Box), the resources, and the costs of the picks of Tricks (which
  // has no row: its picks have different costs) and of Gadgets.
  const ofTinker = rows.filter((r) => r.key === "~:tinker");
  const usesRow = ofTinker.find((r): r is UsesRow => r.kind === "uses")!;
  const original = withChoices(itemAt(plugin, "~:orcpub.dnd.e5/classes", "~:tinker") as StoredMap, [
    { row: usesRow, choice: startChoice(usesRow) },
  ]) as ItemRecord;
  const lines = ofTinker.flatMap((r) => (r.kind === "resource" ? [r.line] : []));
  const costs = new Map(ofTinker.flatMap((r) => (r.kind === "option" ? [[r.option.feature, r.option.cost] as const] : [])));
  const gone = lines.map((line) => line.resource.feature);
  const traits = maps(original["~:traits"]).flatMap((t, i) => (gone.includes(i) ? [] : [costs.has(i) ? withFeatureCost(t, costs.get(i)!) : t]));
  const [tricks] = lines[0].selections.filter((s) => !s.same);
  const gadgets = ofTinker.find((r) => r.kind === "selection")!.selection;
  expect([tricks.selection, gadgets.selection]).toEqual(["tricks", "gadgets"]);
  const resources = lines.map((line) => toResourceRecord(line.resource));
  expect(resources.map((r) => r["~:key"])).toEqual(["~:steam-engine", "~:focus-reserve", "~:gear-box"]);
  const expected = withPickCost(withPickCost({ ...original, "~:traits": traits, [RESOURCES_KEY]: resources }, "tricks", tricks.cost), "gadgets", gadgets.cost);
  expect(tinker).toEqual(expected);
  expect(pickCost(expected, "tricks")).toEqual({ resource: "steam-engine", amount: 1, picks: { Blast: 3 } });
  // A table of counts by level is stored as the form stores it.
  const cogs = offer.changes.find((c) => c.key === "~:clockwork-path")!.item;
  const cogRow = rows.find((r) => r.kind === "resource" && r.key === "~:clockwork-path") as ResourceRow;
  const cogItem = itemAt(plugin, "~:orcpub.dnd.e5/subclasses", "~:clockwork-path") as ItemRecord;
  const cogTraits = maps(cogItem["~:traits"]).filter((_, i) => i !== cogRow.line.resource.feature);
  expect(cogs).toEqual({ ...cogItem, "~:traits": cogTraits, [RESOURCES_KEY]: [toResourceRecord(cogRow.line.resource)] });
  expect(storedResources(cogs as ItemRecord)[0]["~:amount"]).toMatchObject({ "~:kind": "~:table" });

  const steam = pageRows(plugin, NO_CREATURES)[0].id;
  const skipped = suggestedOffer(plugin, [steam], NO_CREATURES);
  expect(skipped.counts).toEqual({ uses: 1, resources: 3, options: 5, wildShape: 0, features: 9 });
  expect(usesCount(plugin, [steam], NO_CREATURES)).toBe(TINKER_ROWS.length - 1);
});

test("after a write that takes resource features out of :traits, a skipped id of a later feature of the item gets its new index", () => {
  const plugin = resourceReviewPlugin();
  const rows = pageRows(plugin, NO_CREATURES);
  const named = (name: string, kind: string) => rows.find((r) => r.name === name && r.kind === kind)!;
  const saved = [named("Tinker Steam Engine", "resource"), named("Tinker Focus Reserve", "resource")];
  const id = (parts: unknown[]) => JSON.stringify(parts);
  const vent = named("Tinker Vent", "option").id;
  const quickFix = named("Tinker Quick Fix", "uses").id;
  const tide = named("Way of the Tide Tide Step", "option").id;
  const gadgets = named("Tinker Gadgets", "selection").id;
  // A 4-part id of plain uses moves too; an id of a feature that went, of another item, of a selection, or not JSON stays as it is or goes.
  expect(shiftSkipped([vent, quickFix, tide, gadgets, saved[0].id, "old"], saved)).toEqual([
    id(["orcpub.dnd.e5/classes", "tinker", "traits/1", "Vent", "option"]),
    id(["orcpub.dnd.e5/classes", "tinker", "traits/5", "Quick Fix"]),
    tide,
    gadgets,
    "old",
  ]);
  // After a write of the offer, the moved rows have the new ids.
  const offer = suggestedOffer(plugin, [vent], NO_CREATURES);
  const after = { ...plugin, "~:orcpub.dnd.e5/classes": { "~:tinker": offer.changes.find((c) => c.key === "~:tinker")!.item } };
  expect(shiftSkipped([vent], offer.rows)).toEqual([pageRows(after, NO_CREATURES).find((r) => r.name === "Tinker Vent")!.id]);
});

test("after a write that takes resource features out of :traits, a skipped feature with no name stays skipped", () => {
  const base = resourceReviewPlugin();
  const tinker = itemAt(base, "~:orcpub.dnd.e5/classes", "~:tinker") as ItemRecord;
  const traits = maps(tinker["~:traits"]);
  const quickFix = traits.find((t) => t["~:name"] === "Quick Fix")!;
  // A feature with no name, after the resource features of the item: its row name is "Feature N", from its place.
  const unnamed = { "~:description": quickFix["~:description"] };
  const plugin = { ...base, "~:orcpub.dnd.e5/classes": { "~:tinker": { ...tinker, "~:traits": [...traits, unnamed] } } };
  const row = pageRows(plugin, NO_CREATURES).find((r) => r.featureName === `Feature ${traits.length + 1}`)!;
  expect(row.kind).toBe("uses");
  const offer = suggestedOffer(plugin, [row.id], NO_CREATURES);
  const after = { ...plugin, "~:orcpub.dnd.e5/classes": { "~:tinker": offer.changes.find((c) => c.key === "~:tinker")!.item } };
  const shifted = shiftSkipped([row.id], offer.rows);
  const moved = pageRows(after, NO_CREATURES).find((r) => r.kind === "uses" && r.feature["~:name"] === undefined)!;
  expect(moved.featureName).not.toBe(row.featureName);
  expect(shifted).toEqual([moved.id]);
  expect(suggestedOffer(after, shifted, NO_CREATURES).rows.map((r) => r.id)).not.toContain(moved.id);
});

test("a row of plain uses by level stores the table with the frequency", () => {
  const plugin = reviewPlugin();
  const feat = (plugin["~:orcpub.dnd.e5/feats"] as Record<string, StoredMap>)["~:tide-touched"];
  const amount = { "~:kind": "~:table" };
  const frequency = { "~:units": LONG, "~:amount": 1 };
  const changed = withChoices(feat, [{ row: usesRows(plugin).find((r) => r.one === "feat")!, choice: { frequency, amount, type: undefined } }]);
  expect(changed).toMatchObject({ "~:frequency": frequency, [AMOUNT_KEY]: amount });
});
