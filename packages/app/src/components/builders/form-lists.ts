// The SRD lists of the homebrew forms, from the catalogs and the records of the 2014 engine. Each list is made one time,
// at its first call below EngineGate. The keys are the ones that the forms store, and the names are the labels.
import type { Choice } from "../../engine/builder-choices.ts";
import { once, srdCatalogs } from "../../engine/catalogs.ts";
import { engine2014 } from "../../engine/engine-2014.ts";
import type { PickItem } from "./picker-fields.tsx";

const choices = (records: readonly { key: string; name: string }[]): Choice[] => records.map(({ key, name }) => ({ key, name }));
const keys = (records: readonly { key: string }[]): string[] => records.map(({ key }) => key);
const byName = (a: Choice, b: Choice) => a.name.localeCompare(b.name);

export const skills = once(() => choices(srdCatalogs().skills));

type ToolCategory = ReturnType<typeof srdCatalogs>["tools"][number]["toolCategory"];
const toolsOf = (category: ToolCategory) => once(() => choices(srdCatalogs().tools.filter(({ toolCategory }) => toolCategory === category)));
export const musicalInstruments = toolsOf("musical-instrument");
export const artisansTools = toolsOf("artisans-tools");
export const miscTools = toolsOf("misc-tool");
export const vehicles = toolsOf("vehicle");
const TOOL_GROUPS: [group: string, tools: () => Choice[]][] = [
  ["Musical instruments", musicalInstruments],
  ["Artisan's tools", artisansTools],
  ["Other tools", miscTools],
  ["Gaming sets", toolsOf("gaming-set")],
  ["Vehicles", vehicles],
];
/** The tools, with a heading for each kind. */
export const toolItems = once((): PickItem[] => TOOL_GROUPS.flatMap(([group, tools]) => tools().map((tool) => ({ ...tool, group }))));

export const damageTypes = once(() => choices(srdCatalogs().damageTypes));
/** The damage types with the damage from traps, which a pack can name as a resistance. */
export const resistances = once((): Choice[] => [{ key: "traps", name: "Damage from traps" }, ...damageTypes()]);
/** The conditions, and the "exhausted" that a pack can name as one. */
export const conditions = once(() => [...choices(srdCatalogs().conditions), { key: "exhausted", name: "Exhausted" }].sort(byName));

export const sizes = once(() => choices(srdCatalogs().sizes));
/** The keys of the creature types. */
export const creatureTypes = once(() => keys(srdCatalogs().creatureTypes));
/** The alignments of a monster as it stores them: a text in lower case. */
export const monsterAlignments = once(() =>
  srdCatalogs()
    .alignments.map(({ name }) => name.toLowerCase())
    .sort((a, b) => a.localeCompare(b)),
);
export const characterAlignments = once(() => choices(srdCatalogs().alignments.filter(({ kind }) => kind === "character")));
/** Each challenge rating: the number that a monster stores, and its label, such as "1/4". */
export const challengeRatings = once(() => srdCatalogs().challengeRatings.map(({ value, label }): [number, string] => [value, label]));
export const magicItemTypes = once(() => choices(srdCatalogs().magicItemTypes));

const srdRecords = <T extends Parameters<ReturnType<typeof engine2014>["listRecords"]>[0]>(type: T) =>
  engine2014()
    .listRecords(type)
    .map(({ record }) => record);

export const spellSchools = once(() => [...new Set(srdRecords("spells").map(({ school }) => school))].sort());
export const armor = once(() => choices(srdRecords("armor")));

/** The equipment of a category. */
const gearOf = (category: string) => choices(srdRecords("equipment").filter((record) => record.category === category));
/** The equipment options of a background by group. The Compendium entry of a pack background names its equipment by them. */
export const equipmentGroups = once((): [group: string, items: Choice[]][] => [
  ["Clothing", gearOf("clothes")],
  ["Artisan's tools", artisansTools()],
  ["Other tools", miscTools()],
  ["Holy symbols", gearOf("holy-symbol")],
  ["Other equipment", gearOf("adventuring-gear")],
]);

/** The prerequisites of a feat, by the key that its :prereqs set stores. */
export const featPrerequisites = once(() => choices(srdCatalogs().featPrerequisites));
