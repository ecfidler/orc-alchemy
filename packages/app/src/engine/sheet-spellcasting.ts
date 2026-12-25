// The spellcasting of the 2014 sheet: the casters, the known spells and the slots, from the character of the new engine
// (character-2014.ts).
import type { Character2014 } from "./character-2014.ts";
import { type Built2014, engine2014 } from "./engine-2014.ts";
import type { KnownSpell, PrepareCount, Spellcaster, Spellcasting, SpellUses } from "./sheet.ts";
import { featureUsesOf } from "./sheet-features-2014.ts";
import { classNameOf, sourceNameOf, spellNameOf } from "./sheet-records.ts";
import { byKey } from "./sheet-text.ts";

type ClassCaster = Built2014["spellcasting"][number];
type SpecialSpell = ClassCaster["specialSpells"][number];
type InnateSpell = Built2014["innateSpells"][number];
/** A known spell with its level. */
type LeveledSpell = KnownSpell & { level: number };
/** The counts of the character by the source and the key of their spell. */
type SpellCounts = ReadonlyMap<string, { id: string }>;

const spellCounts = (built: Built2014): SpellCounts =>
  new Map(
    engine2014()
      .playCounts({ rules: "2014", built })
      .flatMap(({ id, kind, name, spell }) => (kind === "spell" ? [[`${name}/${spell}`, { id }] as const] : [])),
  );

/** The rests as a cast note names them: "once per long rest". */
const PER_UNIT: Readonly<Record<string, string>> = { "short-rest": "short rest", "long-rest": "long rest", dawn: "day" };

/** How a spell with an own rule is cast; null for a cantrip: "at will", "ritual only", "uses Mystic Arcanum", "once per long rest", or the words of its record. */
function castNoteOf(spell: SpecialSpell | InnateSpell, level: number): string | null {
  if (level === 0) return null;
  if (spell.atWill) return "at will";
  if (spell.ritualOnly) return "ritual only";
  if ("mysticArcanumLevel" in spell && spell.mysticArcanumLevel !== undefined) return "uses Mystic Arcanum";
  const uses = spell.uses ?? ("invocationCost" in spell ? spell.invocationCost?.uses : undefined);
  const unit = PER_UNIT[uses?.recharge ?? ""];
  if (uses?.amount === 1 && unit !== undefined) return `once per ${unit}`;
  return spell.castNote?.trim() || null;
}

/** The uses of a spell with uses of its own: the uses of the invocation that gives it, or a count of the spell. */
function spellUses(character: Character2014, counts: SpellCounts, spell: SpecialSpell | InnateSpell): SpellUses | undefined {
  const cost = "invocationCost" in spell ? spell.invocationCost : undefined;
  const id = cost?.featureId ?? counts.get(`${spell.source}/${spell.spell}`)?.id;
  const uses = cost?.uses ?? spell.uses;
  if (id === undefined || uses === undefined || uses.amount === "unlimited") return undefined;
  const arcanum = "mysticArcanumLevel" in spell && spell.mysticArcanumLevel !== undefined ? "Mystic Arcanum" : undefined;
  const name = cost?.featureName ?? arcanum ?? sourceNameOf(character, spell.source);
  return { ...featureUsesOf(uses, name, character.play.spent[id] ?? 0), amount: uses.amount, id };
}

/** How a spell of a source takes part in preparing, and the ways to cast it now, by the rules of the engine. */
function rulesOf(character: Character2014, key: string, level: number, source: string): Pick<KnownSpell, "prepareKind" | "ways"> {
  const spell = { key, level, source };
  return {
    prepareKind: engine2014().prepareKind(character, spell),
    ways: engine2014().castEligibility(character.play, character, { key, level, givenBy: source, concentration: false }).ways,
  };
}

/** The known spells of a class: its cantrips and its spells, then the spells with a rule of their own, such as those of an invocation. */
function classSpells(character: Character2014, caster: ClassCaster, counts: SpellCounts): LeveledSpell[] {
  const prepared = new Set(caster.prepared);
  const row = (key: string, level: number): LeveledSpell => {
    const rules = rulesOf(character, key, level, caster.classKey);
    return {
      ...namedSpell(character, key),
      level,
      source: classNameOf(character, caster.classKey),
      ability: caster.ability,
      ...rules,
      prepared: rules.prepareKind === "always" || (rules.prepareKind === "can-change" && prepared.has(key)),
      castNote: null,
    };
  };
  const rows = new Map([...caster.cantrips, ...caster.spells].map((key) => [key, row(key, levelOf(character, key))]));
  for (const special of caster.specialSpells) {
    const known = rows.get(special.spell);
    const uses = spellUses(character, counts, special);
    const level = levelOf(character, special.spell, special.level);
    // A known spell with no record has its level here only.
    const spell = known?.level === level ? known : { ...row(special.spell, level), castNote: castNoteOf(special, level) };
    rows.set(special.spell, { ...spell, ...(uses && { uses }) });
  }
  return [...rows.values()];
}

const spellRecord = ({ content }: Character2014, key: string) => engine2014().findRecord2014(content, "spells", key);
const levelOf = (character: Character2014, key: string, fallback = 0) => spellRecord(character, key)?.level ?? fallback;
const namedSpell = (character: Character2014, key: string) => ({ key, name: spellNameOf(character, key) });

function innateSpell(character: Character2014, spell: InnateSpell, counts: SpellCounts): LeveledSpell {
  const uses = spellUses(character, counts, spell);
  const level = levelOf(character, spell.spell, spell.castLevel);
  return {
    ...namedSpell(character, spell.spell),
    level,
    source: sourceNameOf(character, spell.source),
    ability: spell.ability,
    ...rulesOf(character, spell.spell, level, spell.source),
    prepared: false,
    castNote: castNoteOf(spell, level),
    ...(uses && { uses }),
  };
}

/** The casters: each class that casts, and each other source of a spell, such as a race, with the numbers of its spells. */
function castersOf(character: Character2014): Spellcaster[] {
  const { spellcasting, innateSpells } = character.built;
  const classes = spellcasting.map(({ classKey, ability, saveDc, attackBonus, knownMode, preparedCount }) => ({
    name: classNameOf(character, classKey),
    ability,
    saveDc,
    attackBonus,
    prepares: knownMode !== "schedule",
    canPrepare: knownMode === "schedule" ? null : (preparedCount ?? null),
  }));
  const innate = innateSpells.map(({ source, ability, saveDc, attackBonus }) => ({
    name: sourceNameOf(character, source),
    ability,
    saveDc,
    attackBonus,
    prepares: false,
    canPrepare: null,
  }));
  return [...new Map([...innate, ...classes].map((caster) => [caster.name, caster])).values()];
}

/** The prepare count of each class that prepares, in the order of the classes. */
const prepareCountsOf = (character: Character2014): PrepareCount[] =>
  engine2014()
    .preparedStatus(character)
    .map(({ classKey, status, ...count }) => ({ className: classNameOf(character, classKey), state: status, ...count }));

/** The levels of the known spells, with the spells of each. */
function byLevel(spells: readonly LeveledSpell[]): Spellcasting["byLevel"] {
  const levels = Map.groupBy(spells, ({ level }) => level);
  return [...levels].map(([level, rows]) => ({ level, spells: byKey(rows.map(({ level: _, ...spell }) => spell)) })).sort((a, b) => a.level - b.level);
}

/** The slots of each level with their spent count, and the pact slots apart. */
function slotsOf({ built: { spellSlots, pactSlots }, play: { slotsSpent } }: Character2014): Pick<Spellcasting, "slots" | "pact"> {
  const slots = spellSlots.map((count, i) => ({ level: i + 1, count, spent: Math.min(count, slotsSpent.regular[i + 1] ?? 0) }));
  const pact = pactSlots && { slotLevel: pactSlots.level, count: pactSlots.count, spent: Math.min(pactSlots.count, slotsSpent.pact) };
  return { slots: slots.filter(({ count }) => count > 0), pact };
}

/** The spellcasting of the sheet; null when the character knows no spell. */
export function toSpellcasting(character: Character2014): Spellcasting | null {
  const { spellcasting, innateSpells } = character.built;
  const counts = spellCounts(character.built);
  const spells = [
    ...spellcasting.flatMap((caster) => classSpells(character, caster, counts)),
    ...innateSpells.map((spell) => innateSpell(character, spell, counts)),
  ];
  if (spells.length === 0) return null;
  return {
    ...slotsOf(character),
    casters: castersOf(character),
    byLevel: byLevel(spells),
    prepareCounts: prepareCountsOf(character),
    knownModes: Object.fromEntries(spellcasting.map(({ classKey, knownMode }) => [classNameOf(character, classKey), knownMode])),
  };
}
