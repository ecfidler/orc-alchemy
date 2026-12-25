// The spells and slots that change between two sheets (ORC-597, docs/design/level-up.md "Spells and slots").
import type { ReplacementKind } from "./level-up.ts";
import type { KnownSpell, Named, Sheet } from "./sheet.ts";
import { casterName, casterPairs, changeOf, countChange, type ValueChange } from "./sheet-changes-numbers.ts";
import { byName, ordinal } from "./sheet-text.ts";
import { type SpellLookup, spellName } from "./spell-records.ts";
import type { PactSlots } from "./spells.ts";

/**
 * A line of Spells and slots: the names of spells, a number of spells that opens to the names ("17 spells"), or a value
 * that changes.
 */
export type SpellLine =
  | { kind: "names"; label: string; spells: Named[] }
  | { kind: "count"; label: string; spells: Named[] }
  | { kind: "value"; label: string; change: ValueChange };

/** A replacement of the level: the pick that went and the pick that came. */
export interface Replaced {
  kind: ReplacementKind;
  old: Named;
  now: Named;
}

type LeveledSpell = KnownSpell & { level: number };
const spellsOf = (sheet: Sheet): LeveledSpell[] => (sheet.spellcasting?.byLevel ?? []).flatMap(({ level, spells }) => spells.map((s) => ({ ...s, level })));
const idOf = (spell: KnownSpell) => `${spell.source}/${spell.key}`;

/** The spells and slots that change, in the order of the spec. The lookup gives the names of the spells. A spell that replaced one is not also new. */
export function spellChanges(before: Sheet, after: Sheet, lookup: SpellLookup | null, replaced: readonly Replaced[] = []): SpellLine[] {
  const nameOf = ({ key, name }: Named) => (lookup ? spellName(lookup, key, name) : name);
  /** Each spell once, by name. */
  const named = (spells: readonly LeveledSpell[]): Named[] =>
    byName([...new Map(spells.map(({ key, name }) => [key, { key, name: nameOf({ key, name }) }])).values()]);
  const names = (label: string, spells: readonly LeveledSpell[], plural = label): SpellLine[] => {
    const list = named(spells);
    return list.length === 0 ? [] : [{ kind: "names", label: list.length === 1 ? label : plural, spells: list }];
  };
  const { cantrips, spells, always, toPrepare } = newSpells(before, after);
  const came = new Set(replaced.flatMap(({ kind, now }) => (kind === "spell" ? [now.key] : [])));
  const replacedLines = (kind: Replaced["kind"], name: (pick: Named) => string) =>
    replaced
      .filter((r) => r.kind === kind)
      .flatMap(({ old, now }) => values(`Replaced ${kind}`, [{ name: null, old: name(old), new: name(now), direction: null }]));
  return [
    ...names("New cantrip", cantrips, "New cantrips"),
    ...names(
      "New spell",
      spells.filter((s) => !came.has(s.key)),
      "New spells",
    ),
    ...replacedLines("spell", nameOf),
    ...replacedLines("invocation", (pick) => pick.name),
    ...names("Always prepared", always),
    ...[...new Set(toPrepare.map((s) => s.level))].map(
      (level): SpellLine => ({
        kind: "count",
        label: `${ordinal(level)}-level spells to prepare from`,
        spells: named(toPrepare.filter((s) => s.level === level)),
      }),
    ),
    ...prepareCounts(before, after),
    ...slotChanges(before, after),
  ];
}

/**
 * The spells that the sheet did not have, each in one list. A spell that the character had can become always prepared,
 * as Protection from Evil and Good at paladin 3, and then it is new in that list only. The mode "all" is a class that
 * prepares from its whole list; its cantrips are picks.
 */
function newSpells(before: Sheet, after: Sheet) {
  const had = new Set(spellsOf(before).map(idOf));
  const wasAlways = new Set(spellsOf(before).flatMap((s) => (s.prepareKind === "always" ? [idOf(s)] : [])));
  const always = spellsOf(after).filter((s) => s.prepareKind === "always" && !wasAlways.has(idOf(s)));
  const listed = new Set(always.map(idOf));
  const added = spellsOf(after).filter((s) => !had.has(idOf(s)) && !listed.has(idOf(s)));
  const leveled = added.filter((s) => s.level > 0);
  const wholeList = (s: KnownSpell) => after.spellcasting?.knownModes[s.source] === "all";
  return {
    always,
    cantrips: added.filter((s) => s.level === 0),
    spells: leveled.filter((s) => !wholeList(s)),
    toPrepare: leveled.filter(wholeList),
  };
}

/** "Spells you can prepare" of each class that prepares. */
function prepareCounts(before: Sheet, after: Sheet): SpellLine[] {
  const preparing = casterPairs(before, after).filter(([, now]) => now.canPrepare !== null);
  const nameOf = casterName(preparing.map(([, now]) => now));
  return preparing.flatMap(([old, now]) => values("Spells you can prepare", countChange(nameOf(now), old?.canPrepare, now.canPrepare ?? 0)));
}

const values = (label: string, changes: ValueChange[]): SpellLine[] => changes.map((change) => ({ kind: "value", label, change }));

/** The slots of each level, then the pact slots. A second class can take slots away, because its levels are then rounded down. */
function slotChanges(before: Sheet, after: Sheet): SpellLine[] {
  const slots = (sheet: Sheet) => new Map(sheet.spellcasting?.slots.map(({ level, count }) => [level, count]));
  const [old, now] = [slots(before), slots(after)];
  const levels = [...new Set([...now.keys(), ...old.keys()])].sort((a, b) => a - b);
  const pact = after.spellcasting?.pact;
  const oldPact = before.spellcasting?.pact;
  return [
    ...levels.flatMap((level) => values(`${ordinal(level)}-level slots`, countChange(null, old.get(level), now.get(level) ?? 0))),
    ...(pact ? values("Pact slots", changeOf(null, oldPact && pactText(oldPact), pactText(pact))) : []),
  ];
}

/** "2 of 3rd level". A higher slot level is more, also with fewer slots. */
const pactText = ({ count, slotLevel }: PactSlots) => ({ text: `${count} of ${ordinal(slotLevel)} level`, size: slotLevel * 10 + count });
