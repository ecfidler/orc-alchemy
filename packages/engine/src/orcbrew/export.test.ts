// The export half of the .orcbrew pipeline against the compiled 2014 engine.
// Spec: docs/design/2014-engine.md ("`.orcbrew` pipeline, conflict
// settlement, and static validation").

import { validateForExport as oracleCheck, parseOrcbrew as oracleParse } from "@pubdoor/dmv";
import { describe, expect, it } from "vitest";
import { type ExportCheck, exportOrcbrew, orcbrewToEdn, parseOrcbrew, renameKey, validateForExport } from "./index.ts";
import type { Homebrew } from "./stored-helpers.ts";
import { bySortedText, FIXTURES, HAS_PRIVATE, PRIVATE, read, sorted } from "./testing.ts";

const E5 = "~:orcpub.dnd.e5/";

function load(text: string, name = "P"): Homebrew {
  const { data } = parseOrcbrew(text, { name });
  if (data === null) throw new Error("The text does not load");
  return data;
}

function textOf(result: ReturnType<typeof exportOrcbrew>): string {
  if (!("text" in result)) throw new Error("The packs are refused");
  return result.text;
}

/** The compiled engine adds a "valid" to the missing fields, and gives each character of the error text as one error. */
function comparable({ valid, packs, filled }: ExportCheck) {
  const checks = Object.entries(packs).map(([name, check]) => ({
    ...check,
    name,
    warnings: [...check.warnings].sort(),
    errors: check.errors.join("").split("\n").sort(),
    itemProblems: bySortedText(check.itemProblems),
    missingFields: bySortedText(
      check.missingFields.flatMap((one) =>
        one["invalid-items"].map((item) => ({
          type: one["content-type"],
          key: item.key,
          name: item.name,
          fields: item["missing-fields"],
          traits: item["traits-missing-names"],
        })),
      ),
    ),
  }));
  return sorted({ valid, filled, checks: bySortedText(checks) });
}

function expectOracle(homebrew: Homebrew, options?: { pack?: string }) {
  const before = JSON.stringify(homebrew);
  const ours = validateForExport(homebrew, options);
  expect(comparable(ours)).toEqual(comparable(oracleCheck(homebrew, options) as unknown as ExportCheck));
  expect(JSON.stringify(homebrew)).toBe(before);
  return ours;
}

/** Our parser and the compiled one read the text as the same data, with no fix and no skipped item. */
function expectReadsBack(text: string, expected: Homebrew, name?: string) {
  const options = name === undefined ? {} : { name };
  for (const { data, log, skipped } of [parseOrcbrew(text, options), oracleParse(text, options)]) {
    expect(sorted(data)).toEqual(sorted(expected));
    expect([log.changes, skipped]).toEqual([[], []]);
  }
}

it.each(FIXTURES)("%s: the check is that of the compiled engine, and each pack reads back", (file) => {
  const name = file.replace(/\.orcbrew$/, "");
  const homebrew = load(read(file), name);
  const { valid, filled } = expectOracle(homebrew);
  const expected = valid ? homebrew : filled;
  for (const pretty of [false, true]) {
    const all = exportOrcbrew(homebrew, { pretty, anyway: true });
    expect(all).toMatchObject({ fileName: "all-content.orcbrew" });
    expectReadsBack(textOf(all), expected);
    for (const [pack, plugin] of Object.entries(expected)) {
      const one = exportOrcbrew(homebrew, { pack, pretty, anyway: true });
      expect(one).toMatchObject({ fileName: `${pack}.orcbrew` });
      expectReadsBack(textOf(one), { [pack]: plugin }, pack);
    }
  }
});

const feat = (more: object, key = "~:f"): Homebrew => ({
  P: { [`${E5}feats`]: { [key]: { "~:name": "F", "~:key": "~:f", "~:option-pack": "P", ...more } } },
});

describe("validateForExport gives the result of the compiled engine for", () => {
  it.each<[string, Homebrew, boolean]>([
    ["a valid item", feat({}), true],
    ["a key that is not the map key", feat({ "~:key": "~:g" }), false],
    ["a key that is a text", feat({ "~:key": "f" }), false],
    ["a blank option pack", feat({ "~:option-pack": " " }), false],
    ["an empty option pack", feat({ "~:option-pack": "" }), false],
    ["no option pack", feat({ "~:option-pack": null }), false],
    ["an option pack that is not a text", feat({ "~:option-pack": 5 }), false],
    ["a nil that the import removes", feat({ "~:x": [{ "~:str": null, "~_": 1 }], "~:disabled?": null }), false],
    ["a nil that the import keeps", feat({ "~:ability": null, "~:x": null }), true],
    ["no name, and a trait and an option without one", feat({ "~:name": " ", "~:traits": [{}, { "~:name": "T" }], "~:options": [{}] }), false],
    ["traits that are not a vector", feat({ "~:traits": { "~:a": 1, "~:b": {} } }), false],
    ["a key that starts with a digit", feat({ "~:key": "~:1f" }, "~:1f"), false],
    ["a spell without its fields", { P: { [`${E5}spells`]: { "~:s": { "~:level": "1" } } } }, false],
    [
      "nils and items that are not maps",
      { P: { [`${E5}feats`]: { "~:n": 5, "~:q": null }, [`${E5}spells`]: null, "~:foo": null, "~:disabled?": null }, Q: {} },
      false,
    ],
    ["content that is not items", { P: { [`${E5}feats`]: 7, "~:foo": 1 } }, false],
    ["no packs", {}, true],
  ])("%s", (_name, homebrew, valid) => {
    expect(expectOracle(homebrew).valid).toBe(valid);
  });

  it("one pack of two", () => {
    const homebrew = { ...feat({ "~:key": "~:g" }), Q: { [`${E5}feats`]: { "~:f": {} } } };
    const { packs, filled } = expectOracle(homebrew, { pack: "P" });
    expect(Object.keys(packs)).toEqual(["P"]);
    expect(filled.Q).toBe(homebrew.Q);
    for (const run of [validateForExport, orcbrewToEdn, exportOrcbrew]) expect(() => run(homebrew, { pack: "Z" })).toThrow('No pack named "Z" in homebrew');
  });
});

it("gives the error of the structure as one text", () => {
  expect(validateForExport({ P: { "~:foo": true } }).packs.P?.errors).toEqual([expect.stringMatching(/^Validation errors found:\n {2}• at :foo > 0: /)]);
});

it("refuses packs with problems in words, and writes a file that passes the check anyway", () => {
  const homebrew = {
    P: {
      [`${E5}classes`]: {
        "~:a": { "~:option-pack": "P", "~:key": "~:a", "~:traits": [{}] },
        "~:b": { "~:name": "B", "~:option-pack": "", "~:key": "~:c", "~:level": null },
      },
    },
    Q: {},
  };
  const problems = [
    "Class a: missing name, the name of 1 traits",
    "Class b: its key is not its map key",
    "Class b: its pack name (option-pack) is blank",
    "Class b: it has an empty value that the importer would remove",
    "Some items are missing required fields (names, etc.)",
  ];
  expect(exportOrcbrew(homebrew)).toEqual({ invalid: [{ pack: "P", problems }] });
  expect(exportOrcbrew(homebrew, { pack: "Q" })).toEqual({ fileName: "Q.orcbrew", text: "{}" });
  const text = textOf(exportOrcbrew(homebrew, { pack: "P", anyway: true }));
  expect(validateForExport(load(text)).valid).toBe(true);
});

it("adds line breaks for a pretty text", () => {
  const homebrew = load(read("warlock-test-content.orcbrew"), "W");
  const linesOf = (pretty: boolean) => textOf(exportOrcbrew(homebrew, { pack: "W", pretty })).split("\n").length;
  expect(linesOf(false)).toBe(1);
  expect(linesOf(true)).toBeGreaterThan(10);
});

it("keeps the orc-alchemy.content keys through the import, a rename and the export", () => {
  const extras =
    ':orc-alchemy.content/resources [{:key :ki :name "Ki" :amount {1 2, 5 3}}] :orc-alchemy.content/cost {:resource :ki :amount 1} :orc-alchemy.content/pick-costs {:fly 2} :orc-alchemy.content/amount 3';
  const homebrew = load(`{:orcpub.dnd.e5/classes {:c {:option-pack "P" :key :c :name "C" ${extras} :traits [{:name "T" ${extras}}]}}}`);
  const renamed = renameKey(homebrew, { pack: "P", contentType: "orcpub.dnd.e5/classes", from: "c", to: "d" });
  const text = textOf(exportOrcbrew(renamed, { pack: "P" }));
  expectReadsBack(text, renamed, "P");
  for (const key of ["resources", "cost", "pick-costs", "amount"]) expect(text.split(`:orc-alchemy.content/${key} `)).toHaveLength(3);
});

// Only counts and booleans can appear in a failure.
it.skipIf(!HAS_PRIVATE)("checks and exports a private export as the compiled engine does", { timeout: 60_000 }, () => {
  const homebrew = load(read(PRIVATE));
  const ours = validateForExport(homebrew);
  const theirs = oracleCheck(homebrew) as unknown as ExportCheck;
  expect(JSON.stringify(comparable(ours)) === JSON.stringify(comparable(theirs))).toBe(true);
  const { data, skipped } = oracleParse(textOf(exportOrcbrew(homebrew, { anyway: true })));
  expect(skipped.length).toBe(0);
  expect(JSON.stringify(sorted(data)) === JSON.stringify(sorted(ours.valid ? homebrew : ours.filled))).toBe(true);
});
