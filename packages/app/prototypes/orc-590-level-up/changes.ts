// PROTOTYPE (ORC-590), throwaway: the list of changes, from the sheet before and the sheet after (ORC-583, ORC-589).
import { blocksText, type SrdClass } from "../../src/compendium/srd-text.ts";
import type { Sheet, SheetFeature } from "../../src/engine/sheet.ts";
import { allFeatures } from "../../src/engine/sheet-features.ts";
import { bonusStr } from "../../src/engine/sheet-text.ts";

export interface NewFeature {
  name: string;
  from: string;
  text: string;
}
/** A piece of a text that grows: the same words, words that go, or words that come. */
export type Piece = { kind: "same" | "old" | "new"; text: string };
export interface Grown {
  name: string;
  pieces: Piece[];
}
export interface Change {
  name: string;
  from: string | null;
  to: string;
}
/** One kind of number: one line, which opens when it has more than one change. */
export interface NumberLine {
  label: string;
  changes: Change[];
}
export interface SpellLine {
  label: string;
  /** Text after the label: the names, or a count. */
  text: string;
  names?: string[];
  change?: Change;
}
export interface Changes {
  features: NewFeature[];
  grown: Grown[];
  spells: SpellLine[];
  numbers: NumberLine[];
  proficiencies: SpellLine[];
}

const plain = (name: string) => name.replaceAll("\u2019", "'").toLowerCase();

/** The words of two texts, with the words that go and come marked: a longest common subsequence. */
export function pieces(a: string, b: string): Piece[] {
  const x = a.split(/(\s+)/);
  const y = b.split(/(\s+)/);
  const table = Array.from({ length: x.length + 1 }, () => new Array<number>(y.length + 1).fill(0));
  for (let i = x.length - 1; i >= 0; i--)
    for (let j = y.length - 1; j >= 0; j--) table[i][j] = x[i] === y[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
  const out: Piece[] = [];
  const push = (kind: Piece["kind"], text: string) => {
    const last = out.at(-1);
    if (last?.kind === kind) last.text += text;
    else out.push({ kind, text });
  };
  let i = 0;
  let j = 0;
  while (i < x.length || j < y.length) {
    if (i < x.length && j < y.length && x[i] === y[j]) push("same", x[i++]), j++;
    else if (i < x.length && (j >= y.length || table[i + 1][j] >= table[i][j + 1])) push("old", x[i++]);
    else push("new", y[j++]);
  }
  return out;
}

/** Features that are the choice itself, which the pick replaces in the list. */
const CHOICES = /^(ability score improvement|expertise|magical secrets|additional magical secrets|bonus proficiencies|mystic arcanum)$/;

// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: throwaway prototype code
export function changesOf(
  before: Sheet,
  after: Sheet,
  classKey: string,
  srd: SrdClass | undefined,
  spellName: (key: string, fallback: string) => string,
  swaps: { old: string; next: string }[],
): Changes {
  const old = new Map(allFeatures(before.features).map((f) => [f.id, f]));
  const klass = after.classes.find((c) => c.key === classKey);
  const level = klass?.level ?? 1;
  const replaced = new Set(after.resources?.replaced ?? []);
  const subclass = srd?.subclasses.find((s) => plain(s.name) === plain(klass?.subclass ?? ""));
  const srdFeatures = [...(srd?.features ?? []), ...(subclass?.features ?? [])];
  const srdOf = (name: string) => srdFeatures.find((f) => plain(f.name) === plain(name));
  const from = `${klass?.name ?? ""} ${level}`;

  const now = allFeatures(after.features);
  const added = now.filter((f) => !old.has(f.id));
  const features: NewFeature[] = added.map((f) => ({ name: f.name, from, text: srdOf(f.name) ? blocksText(srdOf(f.name)!.text) : f.text }));
  // A feature of the class at this level that has no entry on the sheet, such as Extra Attack.
  const names = new Set([...now, ...added].map((f) => plain(f.name)));
  const choiceNames = new Set([plain(srd?.subclassTitle ?? "")]);
  for (const f of srdFeatures)
    if (
      f.level === level &&
      !names.has(plain(f.name)) &&
      !CHOICES.test(plain(f.name)) &&
      !choiceNames.has(plain(f.name)) &&
      !features.some((g) => plain(g.name) === plain(f.name))
    )
      features.push({ name: f.name, from, text: blocksText(f.text) });

  const uses = (f: SheetFeature | undefined) => (typeof f?.uses?.amount === "number" ? f.uses.amount : null);
  const grown: Grown[] = now.flatMap((f) => {
    const was = old.get(f.id);
    if (!was || replaced.has(f.id) || was.text === f.text) return [];
    return [{ name: f.name, pieces: pieces(was.text, f.text) }];
  });

  const lines: NumberLine[] = [];
  const line = (label: string, changes: (Change | null)[]) => {
    const list = changes.filter((c): c is Change => c !== null && c.from !== c.to);
    if (list.length > 0) lines.push({ label, changes: list });
  };
  const change = (name: string, a: number | string | null, b: number | string): Change | null =>
    String(a) === String(b) ? null : { name, from: a === null ? null : String(a), to: String(b) };
  line("Hit point maximum", [change("Hit point maximum", before.maxHitPoints, after.maxHitPoints)]);
  if (before.currentHitPoints !== null)
    line("Current hit points", [change("Current hit points", before.currentHitPoints, after.currentHitPoints ?? after.maxHitPoints)]);
  const dice = (sheet: Sheet) => sheet.hitDice.map((d) => d);
  const text = (list: { die: number; total: number }[]) => list.map((d) => `${d.total}d${d.die}`).join(" and ");
  line("Hit dice", [change("Hit dice", text(dice(before)), text(dice(after)))]);
  line("Proficiency bonus", [change("Proficiency bonus", bonusStr(before.proficiencyBonus), bonusStr(after.proficiencyBonus))]);
  line("Attacks with the Attack action", [change("Attacks", before.numberOfAttacks, after.numberOfAttacks)]);
  const ability = { str: "Strength", dex: "Dexterity", con: "Constitution", int: "Intelligence", wis: "Wisdom", cha: "Charisma" };
  line(
    "Ability scores",
    after.abilities.map((a, i) =>
      change(ability[a.ability], `${before.abilities[i].score} (${bonusStr(before.abilities[i].modifier)})`, `${a.score} (${bonusStr(a.modifier)})`),
    ),
  );
  line(
    "Saving throws",
    after.abilities.map((a, i) => change(ability[a.ability], bonusStr(before.abilities[i].save), bonusStr(a.save))),
  );
  line(
    "Skills",
    after.skills.map((k) => change(k.name, bonusStr(before.skills.find((s) => s.key === k.key)?.bonus ?? 0), bonusStr(k.bonus))),
  );
  line("Passive Perception", [change("Passive Perception", before.passivePerception, after.passivePerception)]);
  line("Initiative", [change("Initiative", bonusStr(before.initiative), bonusStr(after.initiative))]);
  line("Armor Class", [change("Armor Class", before.armorClass, after.armorClass)]);
  line(
    "Speed",
    after.speeds.map((s, i) => change(s.label ?? "Speed", before.speeds[i]?.feet ?? null, s.feet)),
  );
  line(
    "Attack bonuses",
    after.weaponAttacks.map((w) => {
      const was = before.weaponAttacks.find((v) => v.key === w.key);
      return was ? change(w.name, bonusStr(was.attackBonus), bonusStr(w.attackBonus)) : null;
    }),
  );
  line(
    "Damage",
    after.weaponAttacks.map((w) => {
      const was = before.weaponAttacks.find((v) => v.key === w.key);
      return was?.damage && w.damage ? change(w.name, was.damage, w.damage) : null;
    }),
  );
  const casterOf = (name: string) => before.spellcasting?.casters.find((c) => c.name === name);
  const casters = after.spellcasting?.casters ?? [];
  const many = casters.length > 1;
  line(
    "Spell save DC",
    casters.map((c) => change(many ? c.name : "Spell save DC", casterOf(c.name)?.saveDc ?? null, c.saveDc)),
  );
  line(
    "Spell attack bonus",
    casters.map((c) =>
      change(many ? c.name : "Spell attack bonus", casterOf(c.name) ? bonusStr(casterOf(c.name)!.attackBonus) : null, bonusStr(c.attackBonus)),
    ),
  );
  for (const r of after.resources?.resources ?? []) {
    const was = before.resources?.resources.find((o) => o.id === r.id);
    if (was) line(r.name, [change(r.name, String(was.count.amount), String(r.count.amount))]);
  }
  for (const f of now)
    if (!replaced.has(f.id) && old.has(f.id) && uses(f) !== uses(old.get(f.id)))
      line(`Uses of ${f.name}`, [change(f.name, uses(old.get(f.id)), uses(f) ?? "no limit")]);

  // Spells and slots.
  const spells: SpellLine[] = [];
  const known = (sheet: Sheet) => (sheet.spellcasting?.byLevel ?? []).flatMap((g) => g.spells.map((s) => ({ ...s, level: g.level })));
  const had = new Set(known(before).map((s) => `${s.source}/${s.key}`));
  const come = known(after).filter((s) => !had.has(`${s.source}/${s.key}`));
  const swapped = new Set(swaps.map((s) => s.next));
  const modes = after.spellcasting?.knownModes ?? {};
  const ordinal = (n: number) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;
  const learned = come.filter((s) => modes[s.source] !== "all" || s.level === 0 || s.alwaysPrepared).filter((s) => !swapped.has(s.key));
  const list = (label: string, items: typeof come) => items.length > 0 && spells.push({ label, text: items.map((s) => spellName(s.key, s.name)).join(", ") });
  list(
    learned.filter((s) => s.level === 0).length === 1 ? "New cantrip" : "New cantrips",
    learned.filter((s) => s.level === 0),
  );
  const leveled = learned.filter((s) => s.level > 0 && !s.alwaysPrepared);
  list(leveled.length === 1 ? "New spell" : "New spells", leveled);
  for (const s of swaps)
    if (come.some((c) => c.key === s.next))
      spells.push({ label: "Replaced spell", text: "", change: { name: "", from: spellName(s.old, s.old), to: spellName(s.next, s.next) } });
  list(
    "Always prepared",
    learned.filter((s) => s.alwaysPrepared),
  );
  const open = come.filter((s) => modes[s.source] === "all" && s.level > 0 && !s.alwaysPrepared);
  for (const n of [...new Set(open.map((s) => s.level))]) {
    const group = open.filter((s) => s.level === n);
    spells.push({
      label: `${ordinal(n)}-level spells to prepare from`,
      text: `${group.length} spells`,
      names: group.map((s) => spellName(s.key, s.name)).sort(),
    });
  }
  for (const c of casters)
    if (c.canPrepare !== null && c.canPrepare !== casterOf(c.name)?.canPrepare)
      spells.push({
        label: "Spells you can prepare",
        text: "",
        change: { name: "", from: String(casterOf(c.name)?.canPrepare ?? 0), to: String(c.canPrepare) },
      });
  for (const s of after.spellcasting?.slots ?? []) {
    const was = before.spellcasting?.slots.find((o) => o.level === s.level)?.count ?? 0;
    if (was !== s.count) spells.push({ label: `${ordinal(s.level)}-level slots`, text: "", change: { name: "", from: String(was), to: String(s.count) } });
  }
  const pact = after.spellcasting?.pact;
  const pactWas = before.spellcasting?.pact;
  if (pact && (pact.count !== pactWas?.count || pact.slotLevel !== pactWas?.slotLevel)) {
    const say = (p: { count: number; slotLevel: number } | null | undefined) => (p ? `${p.count} of ${ordinal(p.slotLevel)} level` : "0");
    spells.push({ label: "Pact slots", text: "", change: { name: "", from: say(pactWas), to: say(pact) } });
  }

  const proficiencies: SpellLine[] = [];
  const more = (label: string, a: string[], b: string[]) => {
    const news = b.filter((n) => !a.includes(n));
    if (news.length > 0) proficiencies.push({ label, text: news.join(", ") });
  };
  more(
    "Skills",
    before.skills.filter((s) => s.proficient).map((s) => s.name),
    after.skills.filter((s) => s.proficient).map((s) => s.name),
  );
  more(
    "Expertise",
    before.skills.filter((s) => s.expertise).map((s) => s.name),
    after.skills.filter((s) => s.expertise).map((s) => s.name),
  );
  more(
    "Saving throws",
    before.abilities.filter((s) => s.saveProficient).map((s) => ability[s.ability]),
    after.abilities.filter((s) => s.saveProficient).map((s) => ability[s.ability]),
  );
  more(
    "Tools",
    before.tools.map((t) => t.name),
    after.tools.map((t) => t.name),
  );
  more("Languages", before.languages, after.languages);
  more("Weapons", before.weaponProficiencies, after.weaponProficiencies);
  more("Armor", before.armorProficiencies, after.armorProficiencies);
  return { features, grown, spells, numbers: lines, proficiencies };
}
