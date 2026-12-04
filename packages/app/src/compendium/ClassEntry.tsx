// The entries of the classes and the subclasses (ORC-397, docs/design/compendium.md "The class entry", "The level
// table" and "The wait for the table of a pack class"). An SRD class shows its text file, with no build of a
// character. A pack class shows its record at once, and the parts that need the engine (the proficiencies and the
// level table) once the engine made them.

import { Label, Table } from "@orc-alchemy/ui";
import { Fragment, type ReactNode, useEffect, useMemo } from "react";
import { Link, useLocation } from "react-router";
import { useMadeInParts } from "../components/ClassDetail.tsx";
import { classEntrySteps, knownClassEntry, type LevelSelection, type LevelTable, SRD_CLASS_DESCRIPTIONS } from "../engine/class-detail.ts";
import { intKeyValue, isMap, tag, untag } from "../engine/content.ts";
import { engine } from "../engine/engine.ts";
import { ordinal } from "../engine/sheet-text.ts";
import { descriptionParts } from "../engine/spell-text.ts";
import { storeClassEntry, storedClassEntry } from "../state/class-tables.ts";
import { useHomebrew } from "../state/homebrew.ts";
import { EntryText, PACT_BOON_ID } from "./EntryText.tsx";
import { EditButton, FactList, type FactRow, LOAD_PROBLEM, mapsOf, Part, plain, type Rec, Relation, textOf, useLoaded } from "./entry-parts.tsx";
import { type CompendiumIndex, type CompendiumItem, INVOCATIONS_CLASS } from "./index.ts";
import { entryPath, itemId, sourceName } from "./list.ts";
import { loadSrdClass, type SrdFeature } from "./srd-text.ts";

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

const srdFeatures = (features: SrdFeature[], index: CompendiumIndex): Feature[] =>
  features.map(({ name, level, text }) => ({ name, level, text: <EntryText blocks={text} index={index} /> }));

/**
 * A pack boon in the Pact Boon feature of a Warlock entry (ORC-398): its name as a lead, its text, and its source with
 * the Edit button. `id` is PACT_BOON_ID on the first pack boon of a pack Warlock with no Pact Boon feature.
 */
function PackBoon({ boon, id }: { boon: CompendiumItem; id?: string }) {
  const text = textOf(boon.record?.[tag("description")]);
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

/** The features of a pack record: the traits that have a level, in the order of the levels, then the traits with no level. */
function packFeatures(record: Rec): Feature[] {
  const traits = mapsOf(record[tag("traits")]).map((trait): Feature => {
    const level = trait[tag("level")];
    return { name: textOf(trait[tag("name")]) ?? "", level: typeof level === "number" ? level : undefined, text: plain(textOf(trait[tag("description")])) };
  });
  const levelOf = (feature: Feature) => feature.level ?? Number.POSITIVE_INFINITY;
  return traits.sort((a, b) => levelOf(a) - levelOf(b));
}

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
                <h3 id={first ? id : undefined} className="scroll-mt-4 text-[17px] font-semibold">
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

/** The page at the place that the address names, such as the Pact Boon feature, once the part with that place shows. */
function useHashPlace(ready: boolean) {
  const { hash } = useLocation();
  useEffect(() => {
    if (ready && hash.length > 1) document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView();
  }, [ready, hash]);
}

/**
 * The level table. It scrolls sideways in its box, and the Level column stays in place. A name in the Features column
 * is a link to the feature on the page, when the page has a feature of that name: "Channel Divinity (1/rest)" opens
 * Channel Divinity, and "Signature Spell" opens Signature Spells. Another name that ends in " feature", such as
 * "Arcane Tradition feature", is a feature of the subclass: it opens the subclasses, when the entry has them.
 */
function LevelTableView({ name, table, features, subclasses }: { name: string; table: LevelTable; features: Feature[]; subclasses: boolean }) {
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

/** What a class entry shows, from the file of an SRD class or from the record of a pack class and the engine. */
interface ClassView {
  description?: ReactNode;
  hitDie?: string;
  hitPoints?: string;
  /** Undefined while the engine makes the parts of a pack class: the wait line shows in their place, and the parts below it show. */
  made?: { proficiencies: FactRow[]; table: LevelTable | null };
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
  useHashPlace(view.made !== undefined);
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
      {view.made === undefined ? (
        <p role="status" className="mt-4">
          Making the level table
        </p>
      ) : (
        <>
          <FactList rows={view.made.proficiencies} />
          <Part heading="Level table" id={PART_IDS.levelTable}>
            {view.made.table === null ? (
              <p>The level table could not be made.</p>
            ) : (
              <LevelTableView name={item.name} table={view.made.table} features={view.features} subclasses={hasSubclasses} />
            )}
          </Part>
        </>
      )}
      {hasSubclasses && (
        <Part heading={view.subclassTitle ?? "Subclasses"} id={PART_IDS.subclasses}>
          {view.subclassesText}
          <ul className="mt-3 list-disc pl-[1.1em]">
            {subclasses.map((subclass) => (
              <li key={itemId(subclass)}>
                <Link to={entryPath(subclass)} className="underline">
                  {subclass.name}
                </Link>
                {subclass.source !== "SRD" && <span className="text-ink-muted"> {sourceName(subclass.source)}</span>}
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

/** The entry of an SRD class, from its file. The description is the sentence of the class card: SRD 5.1 has none. */
function SrdClassParts({ item, index }: { item: CompendiumItem; index: CompendiumIndex }) {
  const { value: srd, failed } = useLoaded(`classes/${item.key}`, () => loadSrdClass(item.key).then((file) => file ?? null));
  if (failed || srd === null) return LOAD_PROBLEM;
  if (srd === undefined) return null;
  const blocks = (value: Parameters<typeof EntryText>[0]["blocks"]) => <EntryText blocks={value} index={index} />;
  const { proficiencies } = srd;
  const view: ClassView = {
    description: <p>{SRD_CLASS_DESCRIPTIONS[item.key]}</p>,
    hitDie: srd.facts.hitDie,
    hitPoints: srd.facts.hitPointsAtLevel1,
    made: {
      proficiencies: [
        ["Saving throws", proficiencies.savingThrows],
        ["Armor and weapons", blocks(proficiencies.armorAndWeapons)],
        ["Skills", proficiencies.skills],
        ["Starting equipment", blocks(proficiencies.startingEquipment)],
      ],
      table: srd.table,
    },
    features: withPackBoons(item, srdFeatures(srd.features, index), index),
    spellsClass: srd.features.some((feature) => feature.name === "Spellcasting" || feature.name === "Pact Magic") ? item.key : undefined,
    subclassTitle: srd.subclassTitle,
    subclassesText: srd.subclassesText && blocks(srd.subclassesText),
  };
  return <ClassEntryView item={item} index={index} view={view} />;
}

const numberOf = (value: unknown) => (typeof value === "number" ? value : undefined);

/** The level selections of a pack class (`:level-selections`). A row with no type, level or count is left out. */
function levelSelections(record: Rec): LevelSelection[] {
  return mapsOf(record[tag("level-selections")]).flatMap((row) => {
    const [type, level, num] = [textOf(row[tag("type")]), numberOf(row[tag("level")]), numberOf(row[tag("num")])];
    return type === undefined || level === undefined || num === undefined ? [] : [{ key: untag(type), level, num }];
  });
}

/**
 * The entry of a pack class. The description and the facts boxes come from the record, at once. The proficiencies and
 * the level table come from the engine, with the content of the store, in short parts between the frames; the engine
 * is loaded, because the index has a pack. The made parts are stored for the build and the content (class-tables.ts,
 * ORC-408), so a visit in a later session has no wait.
 */
function PackClassParts({ item, index }: { item: CompendiumItem; index: CompendiumIndex }) {
  const record = item.record ?? {};
  const content = useHomebrew((state) => state.content);
  const fingerprint = useHomebrew((state) => state.fingerprint);
  // The parts of an earlier session (ORC-408). A read parses the stored text, so it is not done again on each render.
  const stored = useMemo(() => storedClassEntry(fingerprint, item.key), [fingerprint, item.key]);
  const made = useMadeInParts(content, item.key, knownClassEntry(content, item.key) ?? stored, function* () {
    const parts = yield* classEntrySteps({ engine: engine(), content }, item.key, levelSelections(record));
    storeClassEntry(fingerprint, item.key, parts);
    return parts;
  });
  const die = numberOf(record[tag("hit-die")]);
  const help = textOf(record[tag("help")]);
  const features = withPackBoons(item, packFeatures(record), index);
  const spellcasting = record[tag("spellcasting")];
  const listOf = isMap(spellcasting) ? textOf(spellcasting[tag("spell-list-kw")]) : undefined;
  const view: ClassView = {
    description: help === undefined && features.every((feature) => feature.text === undefined) ? <p>The pack gives no text for this class.</p> : plain(help),
    hitDie: die === undefined ? undefined : `d${die}`,
    hitPoints: die === undefined ? undefined : `${die} + your Constitution modifier`,
    made:
      made === null
        ? undefined
        : {
            proficiencies: made.proficiencies.map(({ label, value }): FactRow => [label, value]),
            table: made.table,
          },
    features,
    spellsClass: isMap(spellcasting) ? (listOf === undefined ? item.key : untag(listOf)) : undefined,
    subclassTitle: textOf(record[tag("subclass-title")]),
  };
  return <ClassEntryView item={item} index={index} view={view} />;
}

export function ClassParts({ item, index }: { item: CompendiumItem; index: CompendiumIndex }) {
  return item.source === "SRD" ? <SrdClassParts item={item} index={index} /> : <PackClassParts item={item} index={index} />;
}

/**
 * The fields of a pack subclass that hold its spells by spell level, each with the levels of the class that give the
 * spells of levels 1 to 5. A warlock casts spells of level N from class level 2N - 1.
 */
const SUBCLASS_SPELL_FIELDS: [field: string, at: number[]][] = [
  ["cleric-spells", [1, 3, 5, 7, 9]],
  ["paladin-spells", [3, 5, 9, 13, 17]],
  ["warlock-spells", [1, 3, 5, 7, 9]],
];

/**
 * The spells that a pack subclass gives, as the rows of its table (ORC-421): the level of the class that gives them,
 * and their keys. The spells come from the fields by spell level (`{spell-level {index spell}}`), and from the `spell`
 * level modifiers, at the level of the modifier or at level 1. The rows are in the order of their levels.
 */
function subclassSpells(record: Rec): { level: number; keys: string[] }[] {
  const lists = SUBCLASS_SPELL_FIELDS.flatMap(([field, at]) => {
    const levels = record[tag(field)];
    return Object.entries(isMap(levels) ? levels : {}).flatMap(([spellLevel, spells]) => {
      const level = at[intKeyValue(spellLevel) - 1];
      return level !== undefined && isMap(spells) ? Object.values(spells).map((spell) => ({ level, spell })) : [];
    });
  });
  const modifiers = mapsOf(record[tag("level-modifiers")]).flatMap((modifier) => {
    const value = modifier[tag("value")];
    return modifier[tag("type")] === tag("spell") && isMap(value) ? [{ level: numberOf(modifier[tag("level")]) ?? 1, spell: value[tag("key")] }] : [];
  });
  const byLevel = new Map<number, string[]>();
  for (const { level, spell } of [...lists, ...modifiers]) {
    if (textOf(spell) === undefined) continue;
    const key = untag(spell);
    const keys = byLevel.get(level) ?? [];
    if (!keys.includes(key)) byLevel.set(level, [...keys, key]);
  }
  return [...byLevel].map(([level, keys]) => ({ level, keys })).sort((a, b) => a.level - b.level);
}

/**
 * The entry of a subclass: the description, the features by level, and the spells of a pack subclass as a table by level. The
 * text of an SRD subclass is in the file of its class. A pack subclass with no text has one line in its place.
 */
export function SubclassParts({ item, index }: { item: CompendiumItem; index: CompendiumIndex }) {
  const srd = item.source === "SRD";
  const { value: file, failed } = useLoaded(srd && item.class !== undefined ? `classes/${item.class}` : undefined, () => loadSrdClass(item.class ?? ""));
  useHashPlace(!srd || file !== undefined);
  if (srd) {
    const subclass = file?.subclasses.find((s) => s.key === item.key);
    if (failed || (file !== undefined && subclass === undefined)) return LOAD_PROBLEM;
    if (subclass === undefined) return null;
    return (
      <>
        <EntryText blocks={subclass.description} index={index} />
        <Features features={srdFeatures(subclass.features, index)} />
      </>
    );
  }
  const record = item.record ?? {};
  const texts = [textOf(record[tag("description")]), textOf(record[tag("help")])].flatMap((text) => text ?? []);
  const features = packFeatures(record);
  const spells = subclassSpells(record);
  return (
    <>
      {texts.length === 0 && features.every((feature) => feature.text === undefined) ? (
        <p>The pack gives no text for this subclass.</p>
      ) : (
        plain(texts.join("\n") || undefined)
      )}
      <Features features={features} />
      {spells.length > 0 && (
        <Part heading="Spells">
          <Table
            aria-label="Spells by level"
            columns={[
              { key: "level", heading: "Level", cell: (row: (typeof spells)[number]) => ordinal(row.level) },
              {
                key: "spells",
                heading: "Spells",
                cell: (row: (typeof spells)[number]) =>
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
