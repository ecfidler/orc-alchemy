// The SRD text of the Compendium entries (ORC-392, docs/design/compendium.md "The SRD text in the app"): the shape of
// the items in the text files of srd/, and the loader of each file. A file loads only when an entry needs it.

/**
 * A marked link, `[[<type word>:<key>|<text>]]`, with the three as its groups. The entry text reader draws the marks;
 * the test of the marks and the script that proposes them find them with this pattern also.
 */
export const MARKED_LINK = /\[\[([^:|\]]+):([^|\]]+)\|(.+?)\]\]/g;

/**
 * One block of a text: a paragraph, a paragraph with a bold lead, a list, a table or a small heading. A string can hold
 * the marks `_italic_` and `[[<type word>:<key>|<text>]]`. Only the entry text reader (EntryText.tsx) draws the marks.
 */
export type Block = string | { lead: string; text: string } | { list: string[] } | { table: { columns: string[]; rows: string[][] } } | { heading: string };

/** A trait of a race, or the feature of a background: its name and its text. */
export interface SrdTrait {
  name: string;
  text: Block[];
}

/**
 * A subrace, in the file of the races, inside its race. `race` is the key of the race. The facts are only the facts
 * that differ from the race.
 */
export interface SrdSubrace {
  key: string;
  name: string;
  race: string;
  description: Block[];
  facts: { abilityScores?: string; size?: string; speed?: string; darkvision?: string };
  traits: SrdTrait[];
}

/**
 * A race. The value of a fact is the SRD text of the trait of that name, with no lead, so that the traits do not
 * repeat the facts. A race with no darkvision has no `darkvision` fact.
 */
export interface SrdRace {
  key: string;
  name: string;
  description: Block[];
  facts: { abilityScores: string; size: string; speed: string; darkvision?: string; languages: string };
  traits: SrdTrait[];
  subraces: SrdSubrace[];
}

/** A background. The SRD background has no tool proficiencies, so it has no `tools` fact. */
export interface SrdBackground {
  key: string;
  name: string;
  description: Block[];
  facts: { skills: string; tools?: string; languages?: string; equipment: string };
  feature: SrdTrait;
  /** The text of "Suggested Characteristics" and its tables. */
  characteristics: Block[];
}

/** A feat. */
export interface SrdFeat {
  key: string;
  name: string;
  prerequisite: string;
  description: Block[];
}

/** The content of each text file. */
export interface SrdTextFiles {
  races: SrdRace[];
  backgrounds: SrdBackground[];
  feats: SrdFeat[];
}

// One import for each file, with its literal path, so that the bundler makes a chunk for each.
const IMPORTS: Record<keyof SrdTextFiles, () => Promise<{ default: unknown }>> = {
  races: () => import("./srd/races.json"),
  backgrounds: () => import("./srd/backgrounds.json"),
  feats: () => import("./srd/feats.json"),
};

const loads = new Map<keyof SrdTextFiles, Promise<unknown>>();

/** The items of an SRD text file. The file loads once, as a chunk of its own. After a load that fails, the next call tries again. */
export function loadSrdText<F extends keyof SrdTextFiles>(file: F): Promise<SrdTextFiles[F]> {
  let load = loads.get(file);
  if (load === undefined) {
    load = IMPORTS[file]().then(
      (mod) => mod.default,
      (error) => {
        loads.delete(file);
        throw error;
      },
    );
    loads.set(file, load);
  }
  return load as Promise<SrdTextFiles[F]>;
}
