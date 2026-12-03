// The entry frame and the entries of the races, subraces, backgrounds and feats (ORC-395, docs/design/compendium.md
// "The entry frame", "The text of an entry" and "The parts of each type"), and of the eldritch invocations (ORC-398).
// The text of an SRD item comes from its SRD text file, which loads when the entry opens; the text of a pack item comes
// from its record. The entries of the classes and the subclasses are in ClassEntry.tsx, and the parts of a spell in
// SpellEntry.tsx.

import { ButtonLink, Label, PixelIcon, Table } from "@orc-alchemy/ui";
import type { MouseEvent, ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { EQUIPMENT_GROUPS } from "../components/builders/BackgroundForm.tsx";
import { TOOLS } from "../components/builders/fields.tsx";
import { classIcon } from "../components/class-icons.ts";
import { isMap, setItems, tag, untag } from "../engine/content.ts";
import { ABILITY_NAMES, abilityOfKey, capitalized } from "../engine/sheet-text.ts";
import { ClassParts, SubclassParts } from "./ClassEntry.tsx";
import { EntryText } from "./EntryText.tsx";
import { EditButton, FactList, type FactRow, LOAD_PROBLEM, mapsOf, PAGE_TITLE, Part, plain, type Rec, Relation, textOf, useLoaded } from "./entry-parts.tsx";
import {
  type CompendiumIndex,
  type CompendiumItem,
  type CompendiumType,
  feetText,
  INVOCATIONS_CLASS,
  LIST_TYPES,
  sizeText,
  TYPES,
  type TypeWord,
} from "./index.ts";
import { entryPath, itemId, sourceName } from "./list.ts";
import { SpellParts } from "./SpellEntry.tsx";
import { type Block, loadSrdText, type SrdBackground, type SrdFeat, type SrdInvocation, type SrdRace, type SrdTextFiles, type SrdTrait } from "./srd-text.ts";

/** The state that a link from a list gives to the entry: the address of the list, with its filters. */
export interface FromList {
  list: string;
}

/** The list that shows the items of the type: its own list, or the races list for a subrace. A subclass has none. */
export const listOf = (word: TypeWord): CompendiumType | undefined => LIST_TYPES.find((type) => type.word === (word === "subraces" ? "races" : word));

/** The link back: the text and the address. A subclass links to its class; a type with no list and no class, to the first page. */
function backOf(item: CompendiumItem, index: CompendiumIndex): [text: string, to: string] {
  const parent = item.type === "subclasses" && item.class !== undefined ? index.itemFor("classes", item.class) : undefined;
  if (parent) return [parent.name, entryPath(parent)];
  const list = listOf(item.type);
  return list ? [list.name, `/compendium/${list.word}`] : ["Compendium", "/compendium"];
}

/**
 * The link back. When the entry opened from its list, the link goes back in the history, so the list shows with the
 * same filters and at the same place; its address is that of the list, for a new tab.
 */
function BackLink({ item, index }: { item: CompendiumItem; index: CompendiumIndex }) {
  const navigate = useNavigate();
  const from = (useLocation().state as FromList | null)?.list;
  const [text, to] = backOf(item, index);
  const back = (event: MouseEvent) => {
    if (from === undefined || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    navigate(-1);
  };
  return (
    <ButtonLink icon="left" render={<Link to={from ?? to} onClick={back} />}>
      {text}
    </ButtonLink>
  );
}

/** The words of a source in a sentence: "the SRD" or "the pack Tome of Tricks". */
const sourceWords = (item: CompendiumItem) => (item.source === "SRD" ? "the SRD" : `the pack ${item.source.pack}`);

/**
 * The page of an entry: the link back, the name, the source with the Edit button of a pack item, the line about the
 * other source when a character does not get this item, and the parts of the type. The text has the measure of a text
 * page (44rem); a table can use the full width.
 */
export function EntryPage({ item, index }: { item: CompendiumItem; index: CompendiumIndex }) {
  const used = index.itemFor(item.type, item.key);
  // The class icon, before the name of an SRD class.
  const icon = item.type === "classes" && item.source === "SRD" ? classIcon(item.key) : undefined;
  // The class of a subclass, which shows before the source (ORC-414).
  const parent = item.type === "subclasses" && item.class !== undefined ? index.itemFor("classes", item.class) : undefined;
  return (
    // Text reads at 36rem, about 70 characters; the headings, the facts and the tables have the wider measure of the entry, 44rem
    // (ORC-407). `.ui-table-box` is the box of each Table of the ui package, which documents the class for this use.
    <article className="[&_:is(dl,h1,h2,h3,h4,.ui-table-box)]:max-w-[44rem] [&_:is(p,ul)]:max-w-[36rem]">
      <BackLink item={item} index={index} />
      <h1 className={`mt-5 flex items-center gap-2.5 ${PAGE_TITLE}`}>
        {icon && <PixelIcon name={icon} className="me-0 size-8" />}
        {item.name}
      </h1>
      <div className="mt-1 flex min-h-9 max-w-[44rem] flex-wrap items-center justify-between gap-x-4">
        <p className="flex flex-wrap items-baseline gap-x-2">
          {parent && (
            <>
              <Label>Class</Label>
              <Link to={entryPath(parent)} className="me-3 underline">
                {parent.name}
              </Link>
            </>
          )}
          <Label>Source</Label>
          {sourceName(item.source)}
        </p>
        <EditButton item={item} />
      </div>
      {used !== undefined && used !== item && (
        <p className="mt-1">
          Characters use the{" "}
          <Link to={entryPath(used)} className="underline">
            {used.name} of {sourceWords(used)}
          </Link>
          .
        </p>
      )}
      <div className="mt-5">
        <TypeParts item={item} index={index} />
      </div>
    </article>
  );
}

/** The items of an SRD text file once it loads, or undefined while it loads, after a load that fails, or with no file. */
function useSrdFile<F extends keyof SrdTextFiles>(file: F | undefined): { items?: SrdTextFiles[F]; failed?: boolean } {
  const { value: items, failed } = useLoaded(file, () => loadSrdText(file as F));
  return { items, failed };
}

/** The parts of the type. The text of an SRD item waits for its file; nothing shows in its place until then. */
function TypeParts({ item, index }: { item: CompendiumItem; index: CompendiumIndex }) {
  if (item.type === "races" || item.type === "subraces") return <RaceParts item={item} index={index} />;
  if (item.type === "backgrounds") return <FileParts item={item} index={index} file="backgrounds" srdView={srdBackgroundView} />;
  if (item.type === "feats") return <FileParts item={item} index={index} file="feats" srdView={srdFeatView} />;
  if (item.type === "invocations") return <FileParts item={item} index={index} file="invocations" srdView={srdInvocationView} />;
  if (item.type === "classes") return <ClassParts item={item} index={index} />;
  if (item.type === "subclasses") return <SubclassParts item={item} index={index} />;
  if (item.type === "spells") return <SpellParts item={item} index={index} />;
  return null;
}

/**
 * The parts of a race or a subrace. Each needs the races file: an SRD item for its text, a race for the traits of its
 * SRD subraces, and a pack subrace for the darkvision of an SRD race. When the file does not load, a pack item shows
 * its parts all the same, with no traits for the SRD subraces.
 */
function RaceParts({ item, index }: { item: CompendiumItem; index: CompendiumIndex }) {
  const { items: races, failed } = useSrdFile("races");
  if (failed && item.source === "SRD") return LOAD_PROBLEM;
  if (!failed && races === undefined) return null;
  const view = item.source === "SRD" ? srdRaceView(item, races ?? [], index) : packView(item, index, races ?? []);
  return <Parts view={view} type={item.type} index={index} subraces={item.type === "races" && <Subraces race={item} index={index} races={races ?? []} />} />;
}

/** The parts of a background, a feat or an eldritch invocation. Only an SRD item needs its file, and `srdView` reads it. */
function FileParts<F extends "backgrounds" | "feats" | "invocations">({
  item,
  index,
  file,
  srdView,
}: {
  item: CompendiumItem;
  index: CompendiumIndex;
  file: F;
  srdView: (item: CompendiumItem, items: SrdTextFiles[F], index: CompendiumIndex) => View;
}) {
  const srd = item.source === "SRD";
  const { items, failed } = useSrdFile(srd ? file : undefined);
  if (!srd) return <Parts view={packView(item, index, [])} type={item.type} index={index} />;
  if (failed) return LOAD_PROBLEM;
  if (items === undefined) return null;
  return <Parts view={srdView(item, items, index)} type={item.type} index={index} />;
}

/** What an entry shows, from an SRD item or from a pack record. A field that the source does not give is absent. */
interface View {
  /** The facts before the text: the race of a subrace, the prerequisite of a feat. */
  before: FactRow[];
  /** The text, or undefined when the item has none. */
  text?: ReactNode;
  facts: FactRow[];
  /** The traits, or the feature and the features of a background or a feat, each with its text when it has one. */
  traits: { name: string; text?: ReactNode }[];
  /** The suggested characteristics of an SRD background. */
  characteristics?: ReactNode;
  /** The keys of the spells that a pack race or subrace gives. */
  spells: string[];
}

const NO_VIEW: View = { before: [], facts: [], traits: [], spells: [] };

/** The race of a subrace as a fact, or none for a race. */
const raceFact = (item: CompendiumItem, index: CompendiumIndex): FactRow[] =>
  item.race === undefined ? [] : [["Race", <Relation key="race" index={index} type="races" itemKey={item.race} />]];

/** The rows whose value is there. */
const given = (rows: FactRow[]): FactRow[] => rows.filter(([, value]) => value !== undefined && value !== null);

/** The drawing of SRD blocks, and of one SRD sentence, such as the value of a fact. */
function srdText(index: CompendiumIndex) {
  const blocks = (value: readonly Block[]) => <EntryText blocks={value} index={index} />;
  const sentence = (value: string | undefined) => (value === undefined ? undefined : blocks([value]));
  const traits = (list: SrdTrait[]) => list.map((trait) => ({ name: trait.name, text: blocks(trait.text) }));
  return { blocks, sentence, traits };
}

/** The view of an SRD race or subrace. The file has only the facts of a subrace that differ from its race. */
function srdRaceView(item: CompendiumItem, races: SrdRace[], index: CompendiumIndex): View {
  const srd = races.find((race) => race.key === item.key) ?? races.flatMap((race) => race.subraces).find((subrace) => subrace.key === item.key);
  if (srd === undefined) return NO_VIEW;
  const { blocks, sentence, traits } = srdText(index);
  const srdFacts: Partial<SrdRace["facts"]> = srd.facts;
  return {
    before: raceFact(item, index),
    text: blocks(srd.description),
    facts: given([
      ["Ability scores", sentence(srdFacts.abilityScores)],
      ["Size", sentence(srdFacts.size)],
      ["Speed", sentence(srdFacts.speed)],
      ["Darkvision", sentence(srdFacts.darkvision)],
      ["Languages", sentence(srdFacts.languages)],
    ]),
    traits: traits(srd.traits),
    spells: [],
  };
}

function srdBackgroundView(item: CompendiumItem, backgrounds: SrdBackground[], index: CompendiumIndex): View {
  const srd = backgrounds.find((background) => background.key === item.key);
  if (srd === undefined) return NO_VIEW;
  const { blocks, sentence, traits } = srdText(index);
  return {
    before: [],
    text: blocks(srd.description),
    facts: given([
      ["Skills", sentence(srd.facts.skills)],
      ["Tools", sentence(srd.facts.tools)],
      ["Languages", sentence(srd.facts.languages)],
      ["Equipment", sentence(srd.facts.equipment)],
    ]),
    traits: traits([srd.feature]),
    characteristics: blocks(srd.characteristics),
    spells: [],
  };
}

function srdFeatView(item: CompendiumItem, feats: SrdFeat[], index: CompendiumIndex): View {
  const srd = feats.find((feat) => feat.key === item.key);
  if (srd === undefined) return NO_VIEW;
  const { blocks, sentence } = srdText(index);
  return { before: [["Prerequisite", sentence(srd.prerequisite)]], text: blocks(srd.description), facts: [], traits: [], spells: [] };
}

/** The link to the Warlock of an eldritch invocation: the class with the key `warlock` that a character gets. */
const warlockFact = (index: CompendiumIndex): FactRow[] => [["Class", <Relation key="class" index={index} type="classes" itemKey={INVOCATIONS_CLASS.key} />]];

function srdInvocationView(item: CompendiumItem, invocations: SrdInvocation[], index: CompendiumIndex): View {
  const srd = invocations.find((invocation) => invocation.key === item.key);
  if (srd === undefined) return NO_VIEW;
  const { blocks, sentence } = srdText(index);
  return { before: given([["Prerequisite", sentence(srd.prerequisite)]]), text: blocks(srd.description), facts: warlockFact(index), traits: [], spells: [] };
}

/** The names of the maps of an array, such as the names of the traits. A map with no name is left out. */
const namesOf = (value: unknown) => mapsOf(value).flatMap((map) => textOf(map[tag("name")]) ?? []);

const joined = (list: string[]) => (list.length === 0 ? undefined : list.join(", "));
const TOOL_NAMES = new Map(TOOLS.map(({ key, name }) => [key, name]));
const EQUIPMENT_NAMES = new Map(EQUIPMENT_GROUPS.flatMap(([, items]) => items.map(({ key, name }): [string, string] => [key, name])));
/** The words of each tool choice of `profs :tool-options`, one and many. */
const TOOL_CHOICES: Record<string, [string, string]> = {
  "artisans-tool": ["artisan's tool", "artisan's tools"],
  "musical-instrument": ["musical instrument", "musical instruments"],
  "gaming-set": ["gaming set", "gaming sets"],
};
/** The name of a key with no list of names, such as "holy-symbol": "Holy symbol". */
const keyName = (key: string) => capitalized(key.replaceAll("-", " "));

/** The keys of a map whose values are true or a count, such as `{":thieves-tools" true}`. */
const onKeys = (value: unknown) => (isMap(value) ? Object.entries(value).flatMap(([key, on]) => (on ? [untag(key)] : [])) : []);

/** The tools of a pack background: each tool by name, then each choice, such as "1 artisan's tool of your choice". */
function toolsText(profs: Rec): string | undefined {
  const tools = onKeys(profs[tag("tool")]).map((key) => TOOL_NAMES.get(key) ?? keyName(key));
  const options = isMap(profs[tag("tool-options")]) ? Object.entries(profs[tag("tool-options")] as Rec) : [];
  const choices = options.flatMap(([key, n]) => {
    if (typeof n !== "number" || n <= 0) return [];
    const [one, many] = TOOL_CHOICES[untag(key)] ?? [keyName(untag(key)), keyName(untag(key))];
    return [`${n} ${n === 1 ? one : many} of your choice`];
  });
  return joined([...tools, ...choices]);
}

/** The equipment of a pack background: its items, its equipment choices by name, and its gold. */
function equipmentText(record: Rec): string | undefined {
  const items = Object.entries(isMap(record[tag("equipment")]) ? (record[tag("equipment")] as Rec) : {}).flatMap(([key, n]) => {
    const name = EQUIPMENT_NAMES.get(untag(key)) ?? keyName(untag(key));
    return n ? [typeof n === "number" && n > 1 ? `${name} (${n})` : name] : [];
  });
  const treasure = record[tag("treasure")];
  const gp = isMap(treasure) && typeof treasure[tag("gp")] === "number" ? [`${treasure[tag("gp")]} gp`] : [];
  return joined([...items, ...namesOf(record[tag("equipment-choices")]), ...gp]);
}

/** The ability score increase of a pack feat: "+1 to Strength or Dexterity", and the saving throws when it gives them. */
function increaseText(record: Rec): string | undefined {
  const keys = setItems(record[tag("ability-increases")]).map(untag);
  const names = keys.flatMap((key) => {
    const ability = abilityOfKey(key);
    return ability === null ? [] : [ABILITY_NAMES[ability]];
  });
  if (names.length === 0) return undefined;
  return `+1 to ${names.join(" or ")}${keys.includes("saves?") ? ", and proficiency in saving throws with that ability" : ""}`;
}

/** The darkvision of a race that a character gets, such as "60 ft.": from its record, or from the SRD file. */
function raceDarkvision(race: CompendiumItem, races: SrdRace[]): string | undefined {
  if (race.record !== undefined) return feetText(race.record[tag("darkvision")]);
  const sentence = races.find((srd) => srd.key === race.key)?.facts.darkvision;
  const feet = sentence === undefined ? undefined : /(\d+) feet/.exec(sentence)?.[1];
  return feet === undefined ? undefined : `${feet} ft.`;
}

/** The facts of a pack race, or of a pack subrace: only its facts that differ from the race that a character gets. */
function raceFacts(item: CompendiumItem, record: Rec, index: CompendiumIndex, races: SrdRace[]): FactRow[] {
  const darkvision = feetText(record[tag("darkvision")]);
  if (item.type === "races") {
    const languages = joined(setItems(record[tag("languages")]).flatMap((language) => textOf(language) ?? []));
    return given([
      ["Ability scores", item.abilityScores],
      ["Size", item.size],
      ["Speed", item.speed],
      ["Darkvision", darkvision],
      ["Languages", languages],
    ]);
  }
  const race = item.race === undefined ? undefined : index.itemFor("races", item.race);
  const differs = (value: string | undefined, raceValue: () => string | undefined) => (race !== undefined && value === raceValue() ? undefined : value);
  return given([
    ["Ability scores", item.abilityScores],
    ["Size", differs(sizeText(record), () => race?.size)],
    ["Speed", differs(feetText(record[tag("speed")]), () => race?.speed)],
    ["Darkvision", differs(darkvision, () => race && raceDarkvision(race, races))],
  ]);
}

/** The view of a pack item, from its record. `races` is the SRD races file, or nothing when it did not load. */
function packView(item: CompendiumItem, index: CompendiumIndex, races: SrdRace[]): View {
  const record = item.record ?? {};
  const field = (name: string) => record[tag(name)];
  // The description and the help are two paragraphs.
  const texts = [textOf(field("description")), textOf(field("help"))].flatMap((t) => t ?? []);
  const view: View = {
    before: [],
    text: plain(texts.length === 0 ? undefined : texts.join("\n")),
    facts: [],
    traits: mapsOf(field("traits")).map((trait) => ({ name: textOf(trait[tag("name")]) ?? "", text: plain(textOf(trait[tag("description")])) })),
    spells: mapsOf(field("spells")).flatMap((spell) => {
      const value = spell[tag("value")];
      const key = isMap(value) ? textOf(value[tag("key")]) : undefined;
      return key === undefined ? [] : [untag(key)];
    }),
  };
  if (item.type === "races" || item.type === "subraces") {
    view.before = raceFact(item, index);
    view.facts = raceFacts(item, record, index, races);
  }
  if (item.type === "backgrounds") {
    const profs = isMap(field("profs")) ? (field("profs") as Rec) : {};
    const languages = profs[tag("language-options")];
    const choose = isMap(languages) ? languages[tag("choose")] : undefined;
    view.facts = given([
      ["Skills", item.skills],
      ["Tools", toolsText(profs)],
      ["Languages", typeof choose === "number" && choose > 0 ? `${choose} of your choice` : undefined],
      ["Equipment", equipmentText(record)],
    ]);
  }
  if (item.type === "invocations") view.facts = warlockFact(index);
  if (item.type === "feats") {
    view.before = given([["Prerequisite", item.prerequisite]]);
    view.facts = given([["Ability score increase", increaseText(record)]]);
  }
  return view;
}

/**
 * The parts of a view, in the order of the spec: the facts before the text, the text, the facts, the traits, the
 * subraces of a race, the spells and the suggested characteristics. A pack item with no text has one line in the
 * place of the text.
 */
function Parts({ view, type, index, subraces }: { view: View; type: TypeWord; index: CompendiumIndex; subraces?: ReactNode }) {
  const noText = view.text === undefined && view.traits.every((trait) => trait.text === undefined);
  const one = TYPES.find((t) => t.word === type)!.one;
  const traitsHeading = type === "races" || type === "subraces" ? "Traits" : view.traits.length === 1 ? "Feature" : "Features";
  return (
    <>
      <FactList rows={view.before} />
      {noText ? <p>The pack gives no text for this {one}.</p> : view.text}
      <FactList rows={view.facts} />
      {view.traits.length > 0 && (
        <Part heading={traitsHeading}>
          <div className="flex flex-col gap-4">
            {view.traits.map((trait, i) => (
              <div key={i} className="flex flex-col gap-1">
                {trait.name !== "" && <h3 className="font-semibold">{trait.name}</h3>}
                {trait.text}
              </div>
            ))}
          </div>
        </Part>
      )}
      {subraces}
      {view.spells.length > 0 && (
        <Part heading="Spells">
          <ul className="list-disc pl-[1.1em]">
            {view.spells.map((key, i) => (
              <li key={i}>
                <Relation index={index} type="spells" itemKey={key} />
              </li>
            ))}
          </ul>
        </Part>
      )}
      {view.characteristics && <Part heading="Suggested Characteristics">{view.characteristics}</Part>}
    </>
  );
}

/**
 * The part "Subraces" of a race entry (ORC-404): a row for each subrace whose race is the key of the race, SRD and
 * pack, with the names of its traits. No part when the race has no subrace.
 */
function Subraces({ race, index, races }: { race: CompendiumItem; index: CompendiumIndex; races: SrdRace[] }) {
  const rows = index.items("subraces").filter((subrace) => subrace.race === race.key);
  if (rows.length === 0) return null;
  const srdTraits = new Map(races.flatMap((srd) => srd.subraces).map((subrace) => [subrace.key, subrace.traits.map((trait) => trait.name)]));
  const traitNames = (subrace: CompendiumItem) => (subrace.record === undefined ? (srdTraits.get(subrace.key) ?? []) : namesOf(subrace.record[tag("traits")]));
  return (
    <Part heading="Subraces">
      <Table
        aria-label="Subraces"
        columns={[
          {
            key: "name",
            heading: "Name",
            cell: (row: CompendiumItem) => (
              <Link to={entryPath(row)} className="underline">
                {row.name}
              </Link>
            ),
          },
          { key: "abilityScores", heading: "Ability scores", cell: (row: CompendiumItem) => row.abilityScores },
          { key: "traits", heading: "Traits", cell: (row: CompendiumItem) => traitNames(row).join(", ") },
          { key: "source", heading: "Source", cell: (row: CompendiumItem) => sourceName(row.source) },
        ]}
        rows={rows}
        rowKey={itemId}
      />
    </Part>
  );
}
