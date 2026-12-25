// The key of a name. It is in a file of its own, so that the main chunk of
// the app does not get the rest of the core (orcbrew/stored-helpers.ts).

/**
 * A key from a name (common/name-to-kw): lower case, without apostrophes,
 * and with one "-" for each run of characters that are not a letter, a
 * digit or "_". "Thieves' Tools" gives "thieves-tools".
 */
export const nameToKey = (name: string): string => name.toLowerCase().replace(/'/g, "").replace(/\W+/g, "-");
