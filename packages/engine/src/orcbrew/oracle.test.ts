// The import half of the .orcbrew pipeline against the compiled 2014
// engine, on each fixture and on small texts for the forms that no fixture
// has. Spec: docs/design/2014-engine.md ("`.orcbrew` pipeline, conflict
// settlement, and static validation").

import { parseOrcbrew as oracle } from "@pubdoor/dmv";
import { describe, expect, it } from "vitest";
import { parseEdn } from "../edn/index.ts";
import { parseOrcbrew } from "./index.ts";
import { ednToStored, storedToEdn } from "./stored-edn.ts";
import type { Homebrew } from "./stored-helpers.ts";
import { bySortedText, FIXTURES, HAS_PRIVATE, PRIVATE, read, sorted } from "./testing.ts";
import type { ParsedOrcbrew } from "./types.ts";

const existing = oracle(read("duplicate-external-a.orcbrew"), { name: "a" }).data as Homebrew;

type AnyResult = Pick<ParsedOrcbrew, "success" | "data" | "log" | "conflicts" | "skipped">;

/** A Clojure map with more than 8 keys has no order, so the ids of the conflicts can differ, and so can the order of the details, the conflicts and the lines. */
function comparable({ success, data, log, conflicts, skipped }: AnyResult) {
  return {
    success,
    data: sorted(data),
    // The column of a parse error is ours.
    fields: Object.keys(log)
      .filter((field) => field !== "column")
      .sort(),
    changes: log.changes.map(({ details, ...change }) => ({ ...change, details: Array.isArray(details) ? bySortedText(details) : null })).map(sorted),
    errors: log.errors,
    counts: [log["imported-count"], log["skipped-count"]],
    message: log.message.split("\n").sort(),
    report: Object.values(log["key-conflicts"] ?? {}).map(bySortedText),
    warnings: bySortedText(log["key-warnings"] ?? []),
    conflicts: bySortedText(conflicts.map(({ id: _id, ...conflict }) => conflict)),
    skipped: bySortedText(skipped),
  };
}

function expectOracle(text: string, options: { name?: string; strict?: boolean; existing?: Homebrew } = {}) {
  const ours = parseOrcbrew(text, options);
  expect(comparable(ours)).toEqual(comparable(oracle(text, options) as unknown as AnyResult));
  return ours;
}

const MODES = [false, true].flatMap((strict) => [undefined, existing].map((loaded) => ({ name: "b", strict, existing: loaded })));

describe("each fixture gives the result of the compiled engine", () => {
  it("has the 19 fixtures", () => expect(FIXTURES).toHaveLength(19));

  it.each(FIXTURES)("%s", (file) => {
    const text = read(file);
    for (const mode of MODES) expectOracle(text, mode);

    const pack = file.replace(/\.orcbrew$/, "");
    const recorded = JSON.parse(read(`${pack}.template.json`)).import;
    const { success, log } = parseOrcbrew(text, { name: pack });
    expect(sorted({ success, ...log })).toMatchObject(sorted(recorded) as object);

    const stored = ednToStored(parseEdn(text));
    expect(ednToStored(storedToEdn(stored))).toEqual(stored);
  });

  // A private export of the owner, which is not in the repository. Only counts can appear in a failure.
  it.skipIf(!HAS_PRIVATE)("a private export", { timeout: 60_000 }, () => {
    const text = read(PRIVATE);
    for (const mode of MODES) {
      const ours = comparable(parseOrcbrew(text, mode));
      const theirs = comparable(oracle(text, mode) as unknown as AnyResult);
      const different = Object.keys(ours).filter((field) => JSON.stringify(ours[field as "data"]) !== JSON.stringify(theirs[field as "data"]));
      expect(different).toEqual([]);
    }
  });
});

const E5 = ":orcpub.dnd.e5/";
const spell = (more: string) => `{:option-pack "P" :name "S" :level 1 :school "evocation" ${more}}`;

describe("forms that no fixture has", () => {
  it.each([
    ["empty text", "  \n "],
    ["a stray bracket after the pack", `{${E5}spells {:x ${spell("")}}}\n}`],
    ["a text after the pack that does not parse", `{${E5}spells {}} {:a 08x "`],
    ["an empty map", "{}"],
    ["a key twice", "{:a 1 :a 2}"],
    ["a set item twice", "{:a #{1 1}}"],
    ["a pack that is not a map, next to a good one", `{"A" 5 "B" {${E5}spells {:x ${spell("")}}}}`],
    ["only a pack that is not a map", `{"A" [1]}`],
    ["items that are not valid", `{${E5}spells {:x {:name "X"} :y 5 :z {:option-pack 5} :1a ${spell("")}} ${E5}feats 7 :foo 3}`],
    ["two packs with the same keys", `{"A" {${E5}spells {:x ${spell("")} :y-z ${spell("")}}} "B C's" {${E5}spells {:x ${spell("")}}}}`],
    ["lists, symbols and escapes", `{:l (1 (2)) :u #uuid "00000000-0000-0000-0000-000000000001" :s a/b :t ["~x" "^y" "\`z" "\\"q\\n"]}`],
    ["integer, true and nil keys", `{:b {nil :x 3 1 true {:level nil :ability nil :ac 1}}}`],
    ["set items that are the same after the text normalization", `{:a #{"\u2019" "'"} :b "\u200b~x"}`],
    ["an empty pack name that is taken", `{"" {} "Unnamed Content" {:disabled? nil} "Unnamed Content 2" {}}`],
    ["a trait and an option without a name", `{${E5}races {:r {:option-pack "" :name " " :traits [{} nil {:name "T"}] :options [{:name ""} {:name "B"}]}}}`],
    [
      "options with the same name",
      `{${E5}classes {:c {:option-pack "P" :name "C" :selections {:s {:options [{:name "A" :d 1} {:name "B"} {:name "a" :d 2} {:name "B" :key :q} {}]} :t 5}}}}`,
    ],
    [
      "bare ability keys next to the qualified ones",
      `{${E5}feats {:f {:option-pack "P" :name "F" :abilities {:con 2 :orcpub.dnd.e5.character/con 1 :str 1} :prereqs [:str :spellcasting :orcpub.dnd.e5.character/dex :dex]
        :ability-increases #{:wis :cha :orcpub.dnd.e5.character/cha :saves?} :level-modifiers [{:type :spell :value {:key :x :ability :int}} {:type :spell :value {:key :y}} 5]}}
        ${E5}monsters {:m {:option-pack "P" :name "M" :abilities {:str 1}}}}`,
    ],
    [
      "skill choices",
      `{${E5}classes {:c {:option-pack "P" :name "C" :profs {:skill-options {:options {:arcana true}} :multiclass-skill-options {:options {}}}}}}`,
    ],
  ])("%s", (_name, text) => {
    // The strict text of the errors is in the comparison too.
    for (const strict of [false, true]) expectOracle(text, { strict });
  });

  // The strict text writes an instant and the entries of such a map in another way.
  it("composite keys and dates", () => {
    expectOracle(`{:a {[1] "\u2014" 5 :b} :i #inst "2020-01-01"}`);
  });

  it("keeps the content of a loaded pack that a file with more than one pack does not have", () => {
    const loaded = oracle(`{"A" {${E5}spells {:old ${spell("")} :x ${spell("")}}} "Z" {}}`).data as Homebrew;
    const text = `{"A" {${E5}spells {:x ${spell(":new true")}} ${E5}feats {}} "B" {}}`;
    const { data, packs } = expectOracle(text, { existing: loaded });
    expect(packs).toEqual(["A", "B"]);
    expect(Object.keys(data?.A?.["~:orcpub.dnd.e5/spells"] ?? {})).toEqual(["~:old", "~:x"]);
  });
});
