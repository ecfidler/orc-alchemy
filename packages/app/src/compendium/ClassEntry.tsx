// The entries of the classes and the subclasses (ORC-397, docs/design/compendium.md "The class entry" and "The level
// table"). An SRD class shows the text of its record of the engine. A pack class shows its record as the pack stores it,
// and its proficiencies and its level table from the record that the engine makes of it (class-table.ts).

import { intKeyValue, isStoredMap, tag, untag } from "@orc-alchemy/engine/2014/stored";
import { Label, Table } from "@orc-alchemy/ui";
import { Fragment, type ReactNode, useEffect, useMemo } from "react";
import { Link, useLocation } from "react-router";
import { SRD_CLASS_DESCRIPTIONS } from "../engine/class-detail.ts";
import { packClassParts } from "../engine/class-table.ts";
import { maps } from "../engine/content.ts";
import { type ClassTable2014, engine2014 } from "../engine/engine-2014.ts";
import { ordinal } from "../engine/sheet-text.ts";
import { descriptionParts } from "../engine/spell-text.ts";
import { useHomebrew } from "../state/homebrew.ts";
import { EntryText, PACT_BOON_ID } from "./EntryText.tsx";
import { EditButton, ENTRY_HEADING, FactList, type FactRow, filledText, Part, plain, type Rec, Relation } from "./entry-parts.tsx";
import { type CompendiumIndex, type CompendiumItem, INVOCATIONS_CLASS, isPack } from "./index.ts";
import { entryPath, itemId, sourceName } from "./list.ts";
import { FormsLink } from "./MonsterEntry.tsx";
import { type Block, markdownBlocks } from "./markdown-blocks.ts";
import { wildShapeForms } from "./monster-list.ts";
import { packDescription, packFeatures, type SrdFeature, srdClassText } from "./option-text.ts";

/** A feature of a class or a subclass, as an entry shows it. */
interface Feature {
  name: string;
  level?: number;
  text?: ReactNode;
}

/** The id of a feature on the page, from its name: "Pact Boon" gives PACT_BOON_ID of EntryText.tsx. */
const featureId = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const srdFeatures = (features: readonly SrdFeature[], index: CompendiumIndex): Feature[] =>
  features.map(({ name, level, text }) => ({ name, level, text: <EntryText blocks={text} index={index} /> }));

/**
 * A pack boon in the Pact Boon feature of a Warlock entry (ORC-398): its name as a lead, its text, and its source with
 * the Edit button. `id` is PACT_BOON_ID on the first pack boon of a pack Warlock with no Pact Boon feature.
 */
function PackBoon({ boon, id }: { boon: CompendiumItem; id?: string }) {
  const text = filledText(boon.record?.[tag("description")]);
  const { paragraphs, higherLevels } = text === undefined ? { paragraphs: ["The pack gives no text for this pact boon."] } : descriptionParts(text);
  const [first, ...rest] = [...paragraphs, ...(higherLevels ?? [])];
  return (
    <div id={id} className="flex scroll-mt-4 flex-col gap-[0.55em]">
      <p>
        <b className="font-semibold">{boon.name}.</b> {first}
      </p>
      {rest.map((p, i) => (
        <p key={i}>{p}</p>
      ))}
      <div className="flex min-h-9 flex-wrap items-center gap-x-4">
        <p className="flex items-baseline gap-2">
          <Label>Source</Label>
          {sourceName(boon.source)}
        </p>
        <EditButton item={boon} />
      </div>
    </div>
  );
}

/**
 * The features of a class. For a Warlock, the pack boons of the index are after its Pact Boon feature, in the order of
 * the packs, or else after its last feature. Each source has its boon, also when an SRD boon has the key. The SRD
 * Warlock shows its SRD boons in the text of the feature.
 */
function withPackBoons(item: CompendiumItem, features: Feature[], index: CompendiumIndex): Feature[] {
  const boons = item.key === INVOCATIONS_CLASS.key ? index.items("boons").filter((boon) => boon.source !== "SRD") : [];
  if (boons.length === 0) return features;
  // The trait of level 3 that the engine names Pact Boon.
  const feature = features.findIndex((f) => featureId(f.name) === PACT_BOON_ID && f.level === 3);
  const at = feature === -1 ? features.length - 1 : feature;
  // A feature named Pact Boon at another level has the id, so the first pack boon has it only when no feature does.
  const named = features.some((f) => featureId(f.name) === PACT_BOON_ID);
  const list = (
    <div className="mt-[0.55em] flex flex-col gap-4">
      {boons.map((boon, i) => (
        <PackBoon key={itemId(boon)} boon={boon} id={!named && i === 0 ? PACT_BOON_ID : undefined} />
      ))}
    </div>
  );
  if (at === -1) return [{ name: "", text: list }];
  return features.map((f, i) =>
    i === at
      ? {
          ...f,
          text: (
            <>
              {f.text}
              {list}
            </>
          ),
        }
      : f,
  );
}

/** The features with the part "Forms" under the text of Wild Shape, a feature of the SRD Druid only. */
const withForms = (features: Feature[], index: CompendiumIndex): Feature[] =>
  features.map((feature) =>
    feature.name === "Wild Shape"
      ? {
          ...feature,
          text: (
            <>
              {feature.text}
              <h4 className="mt-1.5 font-semibold">Forms</h4>
              <FormsLink {...wildShapeForms(index)} />
            </>
          ),
        }
      : feature,
  );

/** The features of a pack record (packFeatures), as an entry shows them. */
const recordFeatures = (record: Rec): Feature[] => packFeatures(record).map(({ text, ...feature }) => ({ ...feature, text: plain(text || undefined) }));

/** The features, each with its name as a heading, its level, and its text. The first feature of a name has the id of the name. */
function Features({ features }: { features: Feature[] }) {
  if (features.length === 0) return null;
  const ids = new Set<string>();
  return (
    <Part heading="Features" id={PART_IDS.features}>
      <div className="flex flex-col gap-5">
        {features.map((feature, i) => {
          const id = featureId(feature.name);
          const first = id !== "" && !ids.has(id);
          ids.add(id);
          return (
            <section key={i} className="flex flex-col gap-1">
              {feature.name !== "" && (
                <h3 id={first ? id : undefined} className={`scroll-mt-4 ${ENTRY_HEADING}`}>
                  {feature.name}
                </h3>
              )}
              {feature.level !== undefined && <p className="font-sans text-[12.5px] text-ink-muted">Level {feature.level}</p>}
              {feature.text}
            </section>
          );
        })}
      </div>
    </Part>
  );
}

/** The page at the place that the address names, such as the Pact Boon feature. */
function useHashPlace() {
  const { hash } = useLocation();
  useEffect(() => {
    if (hash.length > 1) document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView();
  }, [hash]);
}

/**
 * The level table. It scrolls sideways in its box, and the Level column stays in place. A name in the Features column
 * is a link to the feature on the page, when the page has a feature of that name: "Channel Divinity (1/rest)" opens
 * Channel Divinity, and "Signature Spell" opens Signature Spells. Another name that ends in " feature", such as
 * "Arcane Tradition feature", is a feature of the subclass: it opens the subclasses, when the entry has them.
 */
function LevelTableView({ name, table, features, subclasses }: { name: string; table: ClassTable2014; features: Feature[]; subclasses: boolean }) {
  const names = new Set(features.map((feature) => feature.name));
  const featureLinks = (cell: string) =>
    cell.split(", ").map((part, i) => {
      const short = part.replace(/ \(.*\)$/, "");
      // The SRD table can name a feature in the singular: "Signature Spell" is the feature Signature Spells.
      const feature = [part, short, `${short}s`].find((name) => names.has(name)) ?? part;
      const href = names.has(feature) ? `#${featureId(feature)}` : subclasses && part.endsWith(" feature") ? `#${PART_IDS.subclasses}` : undefined;
      return (
        <Fragment key={i}>
          {i > 0 && ", "}
          {href === undefined ? (
            part
          ) : (
            <a href={href} className="underline">
              {part}
            </a>
          )}
        </Fragment>
      );
    });
  return (
    <Table
      aria-label={`${name} by level`}
      scroll
      columns={table.columns.map((column, c) => {
        const heading = typeof column === "string" ? column : column.heading;
        return {
          key: String(c),
          heading,
          group: typeof column === "string" ? undefined : column.group,
          cell: (row: { level: number; cells: string[] }) => (heading === "Features" ? featureLinks(row.cells[c]) : row.cells[c]),
        };
      })}
      rows={table.rows.map((cells, i) => ({ level: i + 1, cells }))}
      rowKey={(row) => String(row.level)}
    />
  );
}

/** What a class entry shows, from the record of an SRD class, or from the stored record of a pack class and the engine. */
interface ClassView {
  description?: ReactNode;
  hitDie?: string;
  hitPoints?: string;
  proficiencies: FactRow[];
  table: ClassTable2014;
  features: Feature[];
  /** The key of the class whose spells the class casts, for the link to the spells table. */
  spellsClass?: string;
  subclassTitle?: string;
  subclassesText?: ReactNode;
}

/** A facts box: the heading above the value. */
function FactBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="border border-rule-strong bg-paper-raised px-4 py-2.5">
      <dt>
        <Label>{label}</Label>
      </dt>
      <dd>{value}</dd>
    </div>
  );
}

/** The ids of the parts of a class entry, for the links of the line "On this page". A feature id has no "part-". */
const PART_IDS = {
  levelTable: "part-level-table",
  subclasses: "part-subclasses",
  features: "part-features",
  spells: "part-spells",
  invocations: "part-invocations",
};

/**
 * The parts of a class entry, in the order of the spec. The subclasses are each subclass of the index whose class is
 * the key of the class, so a pack subclass of an SRD class shows on the SRD entry.
 */
function ClassEntryView({ item, index, view }: { item: CompendiumItem; index: CompendiumIndex; view: ClassView }) {
  useHashPlace();
  const subclasses = index.items("subclasses").filter((subclass) => subclass.class === item.key);
  const spells = view.spellsClass === undefined ? undefined : (index.itemFor("classes", view.spellsClass)?.name ?? item.name);
  const hasSubclasses = subclasses.length > 0 || view.subclassesText !== undefined;
  const invocations = item.key === INVOCATIONS_CLASS.key;
  // The line "On this page": a link to each part that the entry has, in the order of the page (ORC-407).
  const onThisPage = (
    [
      [true, PART_IDS.levelTable, "Level table"],
      [hasSubclasses, PART_IDS.subclasses, view.subclassTitle ?? "Subclasses"],
      [view.features.length > 0, PART_IDS.features, "Features"],
      [spells !== undefined, PART_IDS.spells, "Spells"],
      [invocations, PART_IDS.invocations, "Eldritch invocations"],
    ] satisfies [boolean, string, string][]
  ).flatMap(([shows, id, name]) => (shows ? [[id, name] as const] : []));
  return (
    <>
      {view.description}
      {(view.hitDie !== undefined || view.hitPoints !== undefined) && (
        <dl className="mt-4 grid grid-cols-2 gap-3">
          {view.hitDie !== undefined && <FactBox label="Hit die" value={view.hitDie} />}
          {view.hitPoints !== undefined && <FactBox label="Hit points at level 1" value={view.hitPoints} />}
        </dl>
      )}
      <nav aria-label="On this page" className="mt-4 flex max-w-[44rem] flex-wrap items-baseline gap-x-2">
        <Label>On this page</Label>
        {onThisPage.map(([id, name], i) => (
          <Fragment key={id}>
            {i > 0 && (
              <span aria-hidden="true" className="text-ink-muted">
                ·
              </span>
            )}
            <a href={`#${id}`} className="underline">
              {name}
            </a>
          </Fragment>
        ))}
      </nav>
      <FactList rows={view.proficiencies} />
      <Part heading="Level table" id={PART_IDS.levelTable}>
        <LevelTableView name={item.name} table={view.table} features={view.features} subclasses={hasSubclasses} />
      </Part>
      {hasSubclasses && (
        <Part heading={view.subclassTitle ?? "Subclasses"} id={PART_IDS.subclasses}>
          {view.subclassesText}
          <ul className="mt-3 list-disc pl-[1.1em]">
            {subclasses.map((subclass) => (
              <li key={itemId(subclass)}>
                <Link to={entryPath(subclass)} className="underline">
                  {subclass.name}
                </Link>
                {subclass.source !== "SRD" && <span className="text-ink-muted"> ({sourceName(subclass.source)})</span>}
              </li>
            ))}
          </ul>
        </Part>
      )}
      <Features features={view.features} />
      {spells !== undefined && (
        <Part heading="Spells" id={PART_IDS.spells}>
          <Link to={`/compendium/spells?class=${encodeURIComponent(view.spellsClass ?? "")}`} className="underline">
            {spells} spells
          </Link>
        </Part>
      )}
      {invocations && (
        <Part heading="Eldritch invocations" id={PART_IDS.invocations}>
          <Link to="/compendium/invocations" className="underline">
            All eldritch invocations
          </Link>
        </Part>
      )}
    </>
  );
}

/** The entry of an SRD class, from its record. The description is the sentence of the class card: SRD 5.1 has none. */
function SrdClassParts({ item, index }: { item: CompendiumItem; index: CompendiumIndex }) {
  const srd = engine2014().getRecord("classes", item.key);
  const text = srdClassText(item.key);
  if (srd?.table === undefined || text === null) return null;
  const blocks = (value: readonly Block[]) => <EntryText blocks={value} index={index} />;
  const { proficiencies, facts, table, subclassesText } = srd;
  const view: ClassView = {
    description: <p>{SRD_CLASS_DESCRIPTIONS[item.key]}</p>,
    hitDie: facts?.hitDie,
    hitPoints: facts?.hitPointsAtLevel1,
    proficiencies: proficiencies
      ? [
          ["Saving throws", proficiencies.savingThrows],
          ["Armor and weapons", blocks(markdownBlocks(proficiencies.armorAndWeapons))],
          ["Skills", proficiencies.skills],
          ["Starting equipment", blocks(markdownBlocks(proficiencies.startingEquipment))],
        ]
      : [],
    table,
    features: withPackBoons(item, withForms(srdFeatures(text.features, index), index), index),
    spellsClass: text.features.some((feature) => feature.name === "Spellcasting" || feature.name === "Pact Magic") ? item.key : undefined,
    subclassTitle: srd.subclassTitle,
    subclassesText: subclassesText ? blocks(markdownBlocks(subclassesText)) : undefined,
  };
  return <ClassEntryView item={item} index={index} view={view} />;
}

const numberOf = (value: unknown) => (typeof value === "number" ? value : undefined);

/**
 * The entry of a pack class. The description, the facts boxes and the features come from its stored record. The
 * proficiencies and the level table come from the record that the engine makes of it.
 */
function PackClassParts({ item, index }: { item: CompendiumItem; index: CompendiumIndex }) {
  const record = item.record ?? {};
  const homebrew = useHomebrew((state) => state.homebrew);
  const pack = isPack(item.source) ? item.source.pack : "";
  const parts = useMemo(() => packClassParts(homebrew, pack, record), [homebrew, pack, record]);
  const die = numberOf(record[tag("hit-die")]);
  const help = filledText(record[tag("help")]);
  const features = withPackBoons(item, recordFeatures(record), index);
  const spellcasting = record[tag("spellcasting")];
  const listOf = isStoredMap(spellcasting) ? filledText(spellcasting[tag("spell-list-kw")]) : undefined;
  const view: ClassView = {
    description: help === undefined && features.every((feature) => feature.text === undefined) ? <p>The pack gives no text for this class.</p> : plain(help),
    hitDie: die === undefined ? undefined : `d${die}`,
    hitPoints: die === undefined ? undefined : `${die} + your Constitution modifier`,
    proficiencies: parts.proficiencies.map(({ label, value }): FactRow => [label, value]),
    table: parts.table,
    features,
    spellsClass: isStoredMap(spellcasting) ? (listOf === undefined ? item.key : untag(listOf)) : undefined,
    subclassTitle: filledText(record[tag("subclass-title")]),
  };
  return <ClassEntryView item={item} index={index} view={view} />;
}

export function ClassParts({ item, index }: { item: CompendiumItem; index: CompendiumIndex }) {
  return item.source === "SRD" ? <SrdClassParts item={item} index={index} /> : <PackClassParts item={item} index={index} />;
}

/** A row of the spells table of a subclass: a level of the class, and the keys of the spells that the level gives. */
interface SpellRow {
  level: number;
  keys: string[];
}

/**
 * The spells that a pack subclass gives, as the rows of its table (ORC-421): the level of the class that gives them,
 * and their keys. The spells come from the fields by spell level (`{spell-level {index spell}}`), and from the `spell`
 * level modifiers, at the level of the modifier or at level 1. A spell level below 1 or above 5 is in the row of the
 * nearest of the five. The rows are in the order of their levels.
 */
function subclassSpells(record: Rec): SpellRow[] {
  const lists = Object.entries(engine2014().SUBCLASS_SPELL_LEVELS).flatMap(([classKey, at]) => {
    const levels = record[tag(`${classKey}-spells`)];
    return Object.entries(isStoredMap(levels) ? levels : {}).flatMap(([spellLevel, spells]) => {
      const level = at[Math.min(Math.max(intKeyValue(spellLevel) || 1, 1), at.length) - 1];
      return isStoredMap(spells) ? Object.values(spells).map((spell) => ({ level, spell })) : [];
    });
  });
  const modifiers = maps(record[tag("level-modifiers")]).flatMap((modifier) => {
    const value = modifier[tag("value")];
    return modifier[tag("type")] === tag("spell") && isStoredMap(value) ? [{ level: numberOf(modifier[tag("level")]) ?? 1, spell: value[tag("key")] }] : [];
  });
  const byLevel = new Map<number, string[]>();
  for (const { level, spell } of [...lists, ...modifiers]) {
    if (filledText(spell) === undefined) continue;
    const key = untag(spell);
    const keys = byLevel.get(level) ?? [];
    if (!keys.includes(key)) byLevel.set(level, [...keys, key]);
  }
  return [...byLevel].map(([level, keys]) => ({ level, keys })).sort((a, b) => a.level - b.level);
}

/**
 * The entry of a subclass: the description, the features by level, and the spells of a pack subclass as a table by level. A
 * pack subclass with no text has one line in its place.
 */
export function SubclassParts({ item, index }: { item: CompendiumItem; index: CompendiumIndex }) {
  useHashPlace();
  if (item.source === "SRD") {
    const srd = engine2014().getRecord("subclasses", item.key, undefined, item.class);
    const text = srdClassText(item.class ?? "")?.subclasses.find((s) => s.key === item.key);
    if (srd === undefined || text === undefined) return null;
    return (
      <>
        <EntryText blocks={markdownBlocks(srd.description ?? "")} index={index} />
        <Features features={srdFeatures(text.features, index)} />
      </>
    );
  }
  const record = item.record ?? {};
  const description = packDescription(record);
  const features = recordFeatures(record);
  const spells = subclassSpells(record);
  return (
    <>
      {description === "" && features.every((feature) => feature.text === undefined) ? (
        <p>The pack gives no text for this subclass.</p>
      ) : (
        plain(description || undefined)
      )}
      <Features features={features} />
      {spells.length > 0 && (
        <Part heading="Spells">
          <Table
            aria-label="Spells by level"
            columns={[
              { key: "level", heading: "Level", cell: (row: SpellRow) => ordinal(row.level) },
              {
                key: "spells",
                heading: "Spells",
                cell: (row: SpellRow) =>
                  row.keys.map((key, i) => (
                    <Fragment key={key}>
                      {i > 0 && ", "}
                      <Relation index={index} type="spells" itemKey={key} />
                    </Fragment>
                  )),
              },
            ]}
            rows={spells}
            rowKey={(row) => String(row.level)}
          />
        </Part>
      )}
    </>
  );
}
