// Offline SRD 5.1 (2014) monsters converter and pack writer for
// packages/engine/content/srd51-monsters.json (ORC-541).
// Normalizes top-level `persuasion`/`stealth` typos into `skills` and
// `flying-snake`'s `trait` key into `traits`. `srd51-monster-corrections.ts`
// has the corrections of the content (ORC-642), and `srd51-monster-links.ts`
// the links on the names of the spells (ORC-87).

import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { CURRENT_VERSION, FORMAT } from "../src/format/schema.ts";
import { loadPack2014 } from "../src/format/srd51-load.ts";
import type { MonsterEntry2014, MonsterLegendaryActions2014, MonsterRecord2014 } from "../src/format/srd51-monster-schema.ts";
import { type Pack2014, RECORD_TYPES_2014, SRD51_MONSTERS_PACK } from "../src/format/srd51-schema.ts";
import type { Ability2014, Skill2014 } from "../src/rules2014/built.ts";
import { correctMonsters } from "./srd51-monster-corrections.ts";
import { linkSpells } from "./srd51-monster-links.ts";

type RawRecord = Record<string, unknown>;

export const SRD51_ATTRIBUTION =
  'This work includes material taken from the System Reference Document 5.1 ("SRD 5.1") by Wizards of the Coast LLC and available at https://dnd.wizards.com/resources/systems-reference-document. The SRD 5.1 is licensed under the Creative Commons Attribution 4.0 International License available at https://creativecommons.org/licenses/by/4.0/legalcode.';

function nonEmptyString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : undefined;
}

function convertEntries(raw: unknown): MonsterEntry2014[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  const entries: MonsterEntry2014[] = [];
  for (const item of raw) {
    const obj = item as RawRecord;
    const name = nonEmptyString(obj.name);
    const description = nonEmptyString(obj.description);
    if (!name || !description) continue;
    const notes = nonEmptyString(obj.notes);
    entries.push({ name, description, ...(notes ? { notes } : {}) });
  }
  return entries.length > 0 ? entries : undefined;
}

function convertLegendaryActions(raw: unknown): MonsterLegendaryActions2014 | undefined {
  if (typeof raw !== "object" || raw === null) return undefined;
  const obj = raw as RawRecord;
  const description = nonEmptyString(obj.description);
  const actions = convertEntries(obj.actions);
  if (!description || !actions) return undefined;
  return { description, actions };
}

function convertSkills(raw: RawRecord): Partial<Record<Skill2014, number>> | undefined {
  const skills: Partial<Record<Skill2014, number>> = {};
  if (typeof raw.skills === "object" && raw.skills !== null) {
    for (const [k, v] of Object.entries(raw.skills as RawRecord)) {
      if (typeof v === "number") skills[k as Skill2014] = v;
    }
  }
  // Normalize DMV top-level skill typos (`adult-green-dragon`, `ancient-brass-dragon`,
  // `ancient-gold-dragon`, `adult-gold-dragon`, `succubus-incubus`, `spy`).
  if (typeof raw.persuasion === "number" && skills.persuasion === undefined) skills.persuasion = raw.persuasion;
  if (typeof raw.stealth === "number" && skills.stealth === undefined) skills.stealth = raw.stealth;
  return Object.keys(skills).length > 0 ? skills : undefined;
}

function convertSavingThrows(raw: unknown): Partial<Record<Ability2014, number>> | undefined {
  if (typeof raw !== "object" || raw === null) return undefined;
  const saves: Partial<Record<Ability2014, number>> = {};
  for (const [k, v] of Object.entries(raw as RawRecord)) {
    if (typeof v === "number") saves[k as Ability2014] = v;
  }
  return Object.keys(saves).length > 0 ? saves : undefined;
}

function convertHitPoints(raw: unknown): MonsterRecord2014["hitPoints"] {
  const hp = raw as RawRecord;
  return {
    mean: Number(hp.mean),
    dieCount: Number(hp["die-count"]),
    die: Number(hp.die),
    ...(typeof hp.modifier === "number" ? { modifier: hp.modifier } : {}),
  };
}

function convertMonster(raw: RawRecord): MonsterRecord2014 {
  const subtypes = Array.isArray(raw.subtypes) && raw.subtypes.length > 0 ? raw.subtypes.map(String) : undefined;
  const armorNotes = nonEmptyString(raw["armor-notes"]);
  const savingThrows = convertSavingThrows(raw["saving-throws"]);
  const skills = convertSkills(raw);
  const damageVulnerabilities = nonEmptyString(raw["damage-vulnerabilities"]);
  const damageResistances = nonEmptyString(raw["damage-resistances"]);
  const damageImmunities = nonEmptyString(raw["damage-immunities"]);
  const conditionImmunities = nonEmptyString(raw["condition-immunities"]);
  const senses = nonEmptyString(raw.senses);
  const languages = nonEmptyString(raw.languages);
  const description = nonEmptyString(raw.description);
  // Normalize DMV `flying-snake` typo key `trait` into `traits`.
  const traits = convertEntries(raw.traits ?? raw.trait);
  const actions = convertEntries(raw.actions);
  const reactions = convertEntries(raw.reactions);
  const legendaryActions = convertLegendaryActions(raw["legendary-actions"]);

  return {
    key: String(raw.key),
    name: String(raw.name),
    size: String(raw.size) as MonsterRecord2014["size"],
    type: String(raw.type),
    ...(subtypes ? { subtypes } : {}),
    alignment: String(raw.alignment),
    armorClass: Number(raw["armor-class"]),
    ...(armorNotes ? { armorNotes } : {}),
    hitPoints: convertHitPoints(raw["hit-points"]),
    speed: String(raw.speed),
    abilities: {
      str: Number(raw.str),
      dex: Number(raw.dex),
      con: Number(raw.con),
      int: Number(raw.int),
      wis: Number(raw.wis),
      cha: Number(raw.cha),
    },
    ...(savingThrows ? { savingThrows } : {}),
    ...(skills ? { skills } : {}),
    ...(damageVulnerabilities ? { damageVulnerabilities } : {}),
    ...(damageResistances ? { damageResistances } : {}),
    ...(damageImmunities ? { damageImmunities } : {}),
    ...(conditionImmunities ? { conditionImmunities } : {}),
    ...(senses ? { senses } : {}),
    ...(languages ? { languages } : {}),
    challenge: Number(raw.challenge),
    ...(description ? { description } : {}),
    ...(traits ? { traits } : {}),
    ...(actions ? { actions } : {}),
    ...(reactions ? { reactions } : {}),
    ...(legendaryActions ? { legendaryActions } : {}),
  };
}

/** The record with the broken hyphens of the source as one hyphen: "90- foot", and "Good" and "aligned" with two hyphens between them. */
const mendHyphens = (record: MonsterRecord2014): MonsterRecord2014 =>
  JSON.parse(JSON.stringify(record), (_, value) => (typeof value === "string" ? value.replace(/-\u2011/g, "-").replace(/(\d)- (?=foot)/g, "$1-") : value));

/** Converts DMV `monsters.json`, validates via `loadPack2014`, and writes `srd51-monsters.json` + provenance. `spells` are those of the SRD, for the links. */
export function writeSrd51MonstersPack(
  rawList: RawRecord[],
  spells: readonly { key: string; name: string }[],
  engineDir: string,
  sourcePackage: { name: string; version: string },
): { monsters: number } {
  const monsters = linkSpells(correctMonsters(rawList.map(convertMonster)).map(mendHyphens), spells);
  const emptyLists = Object.fromEntries(RECORD_TYPES_2014.map((type) => [type, []]));
  const pack = {
    format: FORMAT,
    version: CURRENT_VERSION,
    rules: "2014",
    pack: {
      id: SRD51_MONSTERS_PACK,
      name: "System Reference Document 5.1 — Monsters",
      license: "CC-BY-4.0",
      attribution: SRD51_ATTRIBUTION,
      modified: true,
    },
    ...emptyLists,
    exhaustionLevels: [],
    deathSaveRules: [],
    monsters,
  } as unknown as Pack2014;

  const loaded = loadPack2014(pack);
  if (!loaded.pack || loaded.issues.length > 0) {
    console.error("srd51-monsters.json validation failed:", JSON.stringify(loaded.issues.slice(0, 20), null, 2));
    process.exit(1);
  }

  const provenance = {
    sourcePackage: sourcePackage.name,
    sourceVersion: sourcePackage.version,
    srd: "SRD 5.1 (CC-BY-4.0)",
    counts: {
      monsters: monsters.length,
      withTraits: monsters.filter((m) => m.traits !== undefined).length,
      withReactions: monsters.filter((m) => m.reactions !== undefined).length,
      withLegendaryActions: monsters.filter((m) => m.legendaryActions !== undefined).length,
    },
  };

  writeFileSync(resolve(engineDir, "content/srd51-monsters.json"), `${JSON.stringify(loaded.pack, null, 2)}\n`, "utf8");
  writeFileSync(resolve(engineDir, "content/srd51-monsters.provenance.json"), `${JSON.stringify(provenance, null, 2)}\n`, "utf8");
  console.log("Wrote srd51-monsters.json and srd51-monsters.provenance.json:", JSON.stringify(provenance.counts));
  return { monsters: monsters.length };
}
