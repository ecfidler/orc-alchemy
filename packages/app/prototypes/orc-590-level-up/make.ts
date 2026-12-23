// Throwaway: writes the start characters. Run from packages/app with node.
import { writeFileSync } from "node:fs";
import { setBaseScores } from "../../src/engine/abilities.ts";
import { builderSteps, treeNodes } from "../../src/engine/builder.ts";
import { raiseLevel } from "../../src/engine/class-block.ts";
import { buildTemplate, engine, loadEngine, type StrictEntity } from "../../src/engine/engine.ts";
import { addAClass, addFirstClass, newCharacter } from "../../src/engine/new-character.ts";
import { setCurrentHitPoints } from "../../src/engine/play.ts";
import { setSpentSlots, slotLayout } from "../../src/engine/spells.ts";

await loadEngine();
const e = engine();
const s = (str: number, dex: number, con: number, int: number, wis: number, cha: number) => ({ str, dex, con, int, wis, cha });
type P = [string[], string];
interface C {
  name: string;
  classes: [string, number][];
  race: P[];
  bg?: boolean;
  scores: ReturnType<typeof s>;
  picks?: P[];
  seed?: number;
  hp?: number;
  pact?: number;
}
const out: Record<string, StrictEntity> = {};
function make(id: string, c: C) {
  let x: StrictEntity = e.setValue(newCharacter(e), "character-name", c.name) as StrictEntity;
  x = setBaseScores(x, "manual-entry", c.scores);
  c.classes.forEach(([k, n], i) => {
    x = i === 0 ? addFirstClass(e, x, k) : addAClass(e, x, k);
    x = raiseLevel(e, x, k, 1, n, "average");
  });
  const tryPick = ([path, key]: P) => {
    try {
      x = e.select(x, path, key) as StrictEntity;
    } catch (err) {
      console.log(id, path.join("/"), key, String(err).slice(0, 160));
    }
  };
  for (const p of c.race) tryPick(p);
  tryPick([["background"], "acolyte"]);
  for (const p of c.picks ?? []) tryPick(p);
  x = e.autofill(x, { seed: c.seed ?? 7, keepAll: true }) as StrictEntity;
  if (c.hp !== undefined) x = setCurrentHitPoints(e, x, c.hp) as StrictEntity;
  if (c.pact !== undefined) x = setSpentSlots(e, x, slotLayout(e.evaluate(x).built), "pact", c.pact) as StrictEntity;
  out[id] = x;
  const ev = e.evaluate(x);
  console.log(`== ${id} hp ${ev.built["max-hit-points"]}`);
  const seen = new Set();
  for (const st of builderSteps(ev.selections, buildTemplate().shape))
    for (const n of treeNodes(st.selections, { picked: true })) {
      if (["Equipment", "Description", "Name"].includes(st.name) || n.key === "hit-points" || n.key === "levels" || seen.has(n)) continue;
      seen.add(n);
      if (n.selected.length || n.remaining) console.log("  ", n.actualPath.join("/"), `${n.min}-${n.max} r${n.remaining}`, n.selected.join(","));
    }
}
const human: P[] = [
  [["race"], "human"],
  [["race", "human", "variant"], "standard-human"],
];
const A = "orcpub.dnd.e5.character/";
const level = (cls: string, n: number, key: string) => ["class", cls, "levels", `level-${n}`, key];
const improve = (cls: string, n: number, ...abilities: string[]): P[] => [
  [level(cls, n, "asi-or-feat"), "ability-score-improvement"],
  ...abilities.map((a): P => [[...level(cls, n, "asi-or-feat"), "ability-score-improvement", "asi"], A + a]),
];
const all = (path: string[], ...keys: string[]): P[] => keys.map((k) => [path, k]);
const halfElf: P[] = [
  [["race"], "half-elf"],
  ...all(["race", "half-elf", "asi"], `${A}dex`, `${A}con`),
  ...all(["race", "half-elf", "skill-proficiency"], "insight", "perception"),
];
const bardSkills = all(["class", "bard", "skill-proficiency"], "performance", "persuasion", "stealth");
make("bard2", {
  name: "Wren Calloway",
  classes: [["bard", 2]],
  race: halfElf,
  scores: s(8, 14, 13, 10, 12, 15),
  picks: [
    ...bardSkills,
    ...all(["class", "bard", "bard-cantrips-known"], "vicious-mockery", "minor-illusion"),
    ...all(["class", "bard", "bard-spells-known"], "charm-person", "healing-word", "faerie-fire", "sleep", "thunderwave"),
  ],
});
make("bard16", {
  name: "Wren Calloway",
  classes: [["bard", 16]],
  race: halfElf,
  scores: s(8, 14, 13, 10, 12, 15),
  picks: [
    [level("bard", 3, "bard-college"), "college-of-lore"],
    ...bardSkills,
    ...improve("bard", 4, "cha", "con"),
    ...improve("bard", 8, "cha", "dex"),
    ...improve("bard", 12, "cha", "dex"),
    ...improve("bard", 16, "con", "wis"),
  ],
});
make("fighter1", {
  name: "Tamsin Reed",
  classes: [["fighter", 1]],
  race: human,
  scores: s(15, 13, 14, 10, 12, 8),
  picks: all(["class", "fighter", "skill-proficiency"], "athletics", "perception"),
});
make("fighter5", {
  name: "Tamsin Reed",
  classes: [["fighter", 5]],
  race: human,
  scores: s(15, 13, 14, 13, 12, 8),
  picks: [
    [level("fighter", 3, "martial-archetype"), "champion"],
    ...improve("fighter", 4, "str", "con"),
    ...all(["class", "fighter", "skill-proficiency"], "athletics", "perception"),
  ],
});
make("rogue3", { name: "Pip Underbough", classes: [["rogue", 3]], race: [[["race"], "halfling"]], scores: s(8, 15, 13, 14, 12, 10) });
make("warlock4", {
  name: "Ilsa Varn",
  classes: [["warlock", 4]],
  race: [[["race"], "tiefling"]],
  scores: s(8, 14, 13, 12, 10, 15),
  picks: [
    ...improve("warlock", 4, "cha", "con"),
    [level("warlock", 3, "pact-boon"), "pact-of-the-blade"],
    ...all(["class", "warlock", "warlock-cantrips-known"], "eldritch-blast", "chill-touch", "mage-hand"),
    ...all(["class", "warlock", "warlock-spells-known"], "charm-person", "unseen-servant", "hold-person", "misty-step", "invisibility"),
    ...all(["class", "warlock", "eldritch-invocations"], "agonizing-blast", "devils-sight"),
  ],
  pact: 1,
});
make("sorcerer2", {
  name: "Corin Vale",
  classes: [["sorcerer", 2]],
  race: human,
  scores: s(8, 13, 14, 10, 12, 15),
});
make("ranger5", {
  name: "Bram Oakhollow",
  classes: [["ranger", 5]],
  race: [[["race"], "elf"]],
  scores: s(12, 15, 13, 10, 14, 8),
  picks: [
    ...improve("ranger", 4, "dex", "wis"),
    ...all(["class", "ranger", "ranger-spells-known"], "cure-wounds", "hunters-mark", "fog-cloud", "pass-without-trace"),
  ],
});
make("cleric4", {
  name: "Dagna Ironbrow",
  classes: [["cleric", 4]],
  race: [[["race"], "dwarf"]],
  scores: s(14, 8, 14, 10, 15, 12),
  picks: improve("cleric", 4, "wis", "con"),
  hp: 28,
});
make("fighter20", { name: "Tamsin Reed", classes: [["fighter", 20]], race: human, scores: s(15, 13, 14, 10, 12, 8) });
let none: StrictEntity = e.setValue(newCharacter(e), "character-name", "Odo Finch") as StrictEntity;
none = e.select(none, ["race"], "human") as StrictEntity;
out.noclass = none;
writeFileSync(new URL("./characters.json", import.meta.url), JSON.stringify(out));
