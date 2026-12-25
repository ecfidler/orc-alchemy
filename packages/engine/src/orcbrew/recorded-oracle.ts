// The answers of the old engine, `@pubdoor/dmv` 0.6.0, that the tests of the 2014 port compare with. They were recorded
// from the live engine before it left the repository (ORC-243), so a test that disagrees with one has found a
// difference from the old engine. The exception is a field that a recorded sheet names in `accepted`: it has the value
// of this engine (convert/recorded-sheets.ts), and a correct change to a rule can change it.

import { readFileSync } from "node:fs";

/** The recorded answers of one test file, by the name of the case. A case that has no answer is an error. */
export function recordedOracle(name: string): <T>(key: string) => T {
  const file = new URL(`../../golden/2014-oracle/${name}.json`, import.meta.url);
  const answers = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;
  return <T>(key: string) => {
    if (!Object.hasOwn(answers, key)) throw new Error(`golden/2014-oracle/${name}.json has no answer of the old engine for "${key}"`);
    return answers[key] as T;
  };
}
