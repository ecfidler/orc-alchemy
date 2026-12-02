// The entries of the classes and the subclasses (ORC-397, docs/design/compendium.md "The class entry", "The level
// table" and "The wait for the table of a pack class"). An SRD class shows its text file, with no build of a
// character. A pack class shows its record at once, and the parts that need the engine (the proficiencies and the
// level table) once the engine made them.

import { Label, Table } from "@orc-alchemy/ui";
import { Fragment, type ReactNode, useEffect } from "react";
import { Link, useLocation } from "react-router";
import { useMadeInParts } from "../components/ClassDetail.tsx";
import { classEntrySteps, knownClassEntry, type LevelSelection, type LevelTable, SRD_CLASS_DESCRIPTIONS } from "../engine/class-detail.ts";
import { isMap, tag, untag } from "../engine/content.ts";
import { engine } from "../engine/engine.ts";
import { useHomebrew } from "../state/homebrew.ts";
import { EntryText } from "./EntryText.tsx";
import { FactList, type FactRow, LOAD_PROBLEM, mapsOf, Part, plain, type Rec, Relation, textOf, useLoaded } from "./entry-parts.tsx";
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
    <Part heading="Features">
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
 * Channel Divinity.
 */
function LevelTableView({ name, table, features }: { name: string; table: LevelTable; features: Feature[] }) {
  const names = new Set(features.map((feature) => feature.name));
  const featureLinks = (cell: string) =>
    cell.split(", ").map((part, i) => {
      const feature = names.has(part) ? part : part.replace(/ \(.*\)$/, "");
      return (
        <Fragment key={i}>
          {i > 0 && ", "}
          {names.has(feature) ? (
            <a href={`#${featureId(feature)}`} className="underline">
              {part}
            </a>
          ) : (
            part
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
  /** Undefined while the engine makes the parts of a pack class: the wait line shows, and nothing below it. */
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

/**
 * The parts of a class entry, in the order of the spec. The subclasses are each subclass of the index whose class is
 * the key of the class, so a pack subclass of an SRD class shows on the SRD entry. The pack boons of the Pact Boon
 * feature come with ORC-398.
 */
function ClassEntryView({ item, index, view }: { item: CompendiumItem; index: CompendiumIndex; view: ClassView }) {
  useHashPlace(view.made !== undefined);
  const subclasses = index.items("subclasses").filter((subclass) => subclass.class === item.key);
  const spells = view.spellsClass === undefined ? undefined : (index.itemFor("classes", view.spellsClass)?.name ?? item.name);
  return (
    <>
      {view.description}
      {(view.hitDie !== undefined || view.hitPoints !== undefined) && (
        <dl className="mt-4 grid grid-cols-2 gap-3">
          {view.hitDie !== undefined && <FactBox label="Hit die" value={view.hitDie} />}
          {view.hitPoints !== undefined && <FactBox label="Hit points at level 1" value={view.hitPoints} />}
        </dl>
      )}
      {view.made === undefined ? (
        <p role="status" className="mt-4">
          Making the level table
        </p>
      ) : (
        <>
          <FactList rows={view.made.proficiencies} />
          <Part heading="Level table">
            {view.made.table === null ? (
              <p>The level table could not be made.</p>
            ) : (
              <LevelTableView name={item.name} table={view.made.table} features={view.features} />
            )}
          </Part>
          <Features features={view.features} />
          {spells !== undefined && (
            <Part heading="Spells">
              <Link to={`/compendium/spells?class=${encodeURIComponent(view.spellsClass ?? "")}`} className="underline">
                {spells} spells
              </Link>
            </Part>
          )}
          {(subclasses.length > 0 || view.subclassesText !== undefined) && (
            <Part heading={view.subclassTitle ?? "Subclasses"}>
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
          {item.key === INVOCATIONS_CLASS.key && (
            <Part heading="Eldritch invocations">
              <Link to="/compendium/invocations" className="underline">
                All eldritch invocations
              </Link>
            </Part>
          )}
        </>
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
    features: srdFeatures(srd.features, index),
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
 * is loaded, because the index has a pack.
 */
function PackClassParts({ item, index }: { item: CompendiumItem; index: CompendiumIndex }) {
  const record = item.record ?? {};
  const content = useHomebrew((state) => state.content);
  const made = useMadeInParts(content, item.key, knownClassEntry(content, item.key), () =>
    classEntrySteps({ engine: engine(), content }, item.key, levelSelections(record)),
  );
  const die = numberOf(record[tag("hit-die")]);
  const help = textOf(record[tag("help")]);
  const features = packFeatures(record);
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

/** The keys of the spells that a pack subclass gives: its spells by spell level (`{spell-level {index spell}}`), and its `spell` level modifiers. */
function subclassSpells(record: Rec): string[] {
  const lists = ["cleric-spells", "paladin-spells", "warlock-spells"].flatMap((field) => {
    const levels = record[tag(field)];
    return isMap(levels) ? Object.values(levels).flatMap((spells) => (isMap(spells) ? Object.values(spells) : [])) : [];
  });
  const modifiers = mapsOf(record[tag("level-modifiers")]).flatMap((modifier) => {
    const value = modifier[tag("value")];
    return modifier[tag("type")] === tag("spell") && isMap(value) ? [value[tag("key")]] : [];
  });
  return [...lists, ...modifiers].flatMap((spell) => (textOf(spell) === undefined ? [] : [untag(spell as string)]));
}

/**
 * The entry of a subclass: the description, the features by level, and the spells of a pack subclass as links. The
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
          <ul className="list-disc pl-[1.1em]">
            {spells.map((key, i) => (
              <li key={i}>
                <Relation index={index} type="spells" itemKey={key} />
              </li>
            ))}
          </ul>
        </Part>
      )}
    </>
  );
}
