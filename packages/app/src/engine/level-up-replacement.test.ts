// The replacement of a spell or an invocation at a new level (ORC-599, docs/design/level-up.md "Replacing a spell or an
// invocation").
import { beforeAll, expect, test } from "vitest";
import { STANDARD_SCORES, setBaseScores } from "./abilities.ts";
import { optionsOf } from "./character-2014.ts";
import { addAClass } from "./class-block.ts";
import { type Content, type Entity2014, engine2014, type Homebrew, loadEngine2014 } from "./engine-2014.ts";
import {
  keepOldPick,
  keptReplacements,
  type LevelUpDraft,
  pickReplacement,
  type ReplacementList,
  type ReplacementSide,
  replacementLists,
  replacementLocks,
  replacementQuestion,
} from "./level-up-replacement.ts";
import { homes } from "./picks-over-max.ts";
import { character, choice, levelUp, type Picks, pick, SRD } from "./test-level-up.ts";
import { casterSubclass } from "./test-subclasses.ts";

beforeAll(() => loadEngine2014());

const BARD = "class/bard/bard-spells-known";
const WARLOCK = "class/warlock/warlock-spells-known";
const INVOCATIONS = "class/warlock/eldritch-invocations";
const RITUALS = `${INVOCATIONS}/book-of-ancient-secrets/book-of-ancient-secrets-rituals`;

/** The popup of a level up with its replacements: the draft at its start, and the calls of the module for a draft. */
function popup(entity: Entity2014, classKey: string, content: Content = SRD) {
  const { before, start, show } = levelUp(entity, classKey, content);
  const at = (draft: LevelUpDraft) => {
    const shown = show(draft.entity, draft.replacements);
    const lists = replacementLists(before.steps, shown.after.steps, classKey, draft.replacements);
    const list = (path: string): ReplacementList => lists.find((l) => l.path.join("/") === path)!;
    return {
      ...shown,
      lists,
      list,
      locks: (path: string) => replacementLocks(shown.after, list(path)),
      pick: (path: string, side: { old: string } | { next: string }) => pickReplacement(before.entity, draft, list(path), side, optionsOf(content)),
      keep: (path: string) => keepOldPick(before.entity, draft, list(path)),
      question: (path: string, side: ReplacementSide | null) => replacementQuestion(before.steps, shown.after.steps, list(path), side),
      kept: () => keptReplacements(lists, draft.replacements),
      /** The picks of the list in the draft. */
      picks: (path: string) => [...homes(shown.after.steps).keys()].find((n) => n.actualPath.join("/") === path)?.selected,
    };
  };
  /** The draft with the two sides picked. */
  const replace = (path: string, old: string, next: string, draft: LevelUpDraft = first) => at(at(draft).pick(path, { old })).pick(path, { next });
  const first: LevelUpDraft = { entity: start, replacements: [] };
  return { before, first, at, replace };
}

const paths = (lists: ReplacementList[]) => lists.map(({ kind, path }) => [kind, path.join("/")]);

// Two or more known spells of each class, one of them to go, and one that comes.
const KNOWN: Record<string, { level: number; picks: Picks; list: string; old: string; next: string }> = {
  bard: {
    level: 4,
    picks: { [BARD]: ["sleep", "bane", "heroism", "identify", "healing-word", "faerie-fire", "charm-person"] },
    list: BARD,
    old: "sleep",
    next: "shatter",
  },
  ranger: {
    level: 5,
    picks: { "class/ranger/ranger-spells-known": ["alarm", "cure-wounds", "jump", "longstrider"] },
    list: "class/ranger/ranger-spells-known",
    old: "jump",
    next: "silence",
  },
  sorcerer: {
    level: 4,
    picks: { "class/sorcerer/sorcerer-spells-known": ["sleep", "shield", "mage-armor", "magic-missile", "web"] },
    list: "class/sorcerer/sorcerer-spells-known",
    old: "sleep",
    next: "fireball",
  },
  warlock: {
    level: 4,
    picks: { [WARLOCK]: ["charm-person", "hold-person", "unseen-servant", "misty-step", "darkness"] },
    list: WARLOCK,
    old: "charm-person",
    next: "fly",
  },
};

test.each(Object.entries(KNOWN))("a replacement keeps the number of known spells of the level: %s", (classKey, { level, picks, list, old, next }) => {
  const { first, at, replace } = popup(character(classKey, level, picks), classKey);
  const had = picks[list];
  const room = at(first).choices.find(({ selection }) => selection.actualPath.join("/") === list)?.selection.max ?? 0;
  // The ranger learns no spell at level 6, so the page has only the replacement.
  expect(room).toBe(classKey === "ranger" ? 0 : 1);
  const draft = at(replace(list, old, next));
  expect(draft.picks(list)).toEqual([...had.filter((key) => key !== old), next]);
  // The new spell is no pick of the level, and the old one gives no room.
  const after = draft.choices.find(({ selection }) => selection.actualPath.join("/") === list);
  if (room === 0) expect(after).toBeUndefined();
  else expect(after!.selection).toMatchObject({ min: 1, max: 1, remaining: 1, selected: [] });
});

test("when a replacement is possible: from the second level with known spells of the class, and from Warlock 3 for invocations", () => {
  const lists = (classKey: string, level: number, picks: Picks) => {
    const { first, at } = popup(character(classKey, level, picks), classKey);
    return paths(at(first).lists);
  };
  expect(lists("bard", 1, { [BARD]: ["sleep"] })).toEqual([["spell", BARD]]);
  expect(lists("ranger", 1, {})).toEqual([]);
  expect(lists("ranger", 2, { "class/ranger/ranger-spells-known": ["alarm"] })).toEqual([["spell", "class/ranger/ranger-spells-known"]]);
  expect(lists("warlock", 1, { [WARLOCK]: ["charm-person"] })).toEqual([["spell", WARLOCK]]);
  expect(lists("warlock", 2, { [INVOCATIONS]: ["devils-sight"] })).toEqual([["invocation", INVOCATIONS]]);
  // The spellbook has no replacement, and its cantrips have none.
  expect(lists("wizard", 2, { "class/wizard/wizard-spells-known": ["alarm"], "class/wizard/wizard-cantrips-known": ["light"] })).toEqual([]);
});

test("no replacement for cantrips, Metamagic, Magical Secrets and Mystic Arcanum", () => {
  const sorcerer = popup(
    character("sorcerer", 9, { "class/sorcerer/metamagic": ["subtle-spell"], "class/sorcerer/sorcerer-cantrips-known": ["light"] }),
    "sorcerer",
  );
  expect(sorcerer.at(sorcerer.first).lists).toEqual([]);
  const bard = popup(character("bard", 10, { "class/bard/magical-secrets": ["fireball"] }), "bard");
  expect(bard.at(bard.first).lists).toEqual([]);
  const warlock = popup(character("warlock", 11, { "class/warlock/levels/level-11/mystic-arcanum-spell-level-6": ["eyebite"] }), "warlock");
  expect(warlock.at(warlock.first).lists).toEqual([]);
});

test("a Bard 1 as the new class of a Fighter has no replacement, and a level of the fighter gives none for the bard", () => {
  const fighter = setBaseScores(character("fighter", 1), "standard-scores", { ...STANDARD_SCORES, cha: 13 });
  const added = popup(fighter, "bard");
  expect(added.at(added.first).lists).toEqual([]);
  const both = popup(pick(addAClass(fighter, "bard", optionsOf()), { [BARD]: ["sleep"] }), "fighter");
  expect(both.at(both.first).lists).toEqual([]);
});

test("Sleep with no new spell changes nothing, and Sleep has the lock in the new spells of the level", () => {
  const { first, at } = popup(character("bard", 2, { [BARD]: ["sleep", "charm-person"] }), "bard");
  expect(
    at(first)
      .list(BARD)
      .known.map((o) => o.name),
  ).toEqual(["Charm Person", "Sleep"]);
  const draft = at(first).pick(BARD, { old: "sleep" });
  expect(draft.entity).toBe(first.entity);
  const half = at(draft);
  expect(half.list(BARD)).toMatchObject({ old: "sleep", next: null });
  const spells = choice(half.choices, BARD);
  expect([...spells.locked]).toEqual([["sleep", "This is the spell you replace."]]);
  expect(spells.selection).toMatchObject({ max: 1, remaining: 1, selected: [] });
  expect(spells.selection.options.find((o) => o.key === "sleep")).toMatchObject({ selected: false });
  expect(spells.selection.options.some((o) => o.key === "charm-person")).toBe(false);
  // The lock stays with the new side, when the draft has no Sleep.
  const { choices } = at(at(draft).pick(BARD, { next: "shatter" }));
  expect([...choice(choices, BARD).locked]).toEqual([["sleep", "This is the spell you replace."]]);
  // With no replacement, no option has a lock.
  expect(choice(at(first).choices, BARD).locked.size).toBe(0);
});

test("the spell that goes has the lock in the Magical Secrets of the level too", () => {
  const { first, at } = popup(character("bard", 9, { [BARD]: ["sleep"] }), "bard");
  const { choices } = at(at(first).pick(BARD, { old: "sleep" }));
  expect([...choice(choices, "class/bard/magical-secrets").locked]).toEqual([["sleep", "This is the spell you replace."]]);
});

test("the locks of New spell: Charm Person is known, a new pick of the level too, and Sleep is the one that goes", () => {
  const { first, at, replace } = popup(character("bard", 2, { [BARD]: ["sleep", "charm-person"] }), "bard");
  const known = "You know this spell already.";
  const learned = { ...first, entity: pick(first.entity, { [BARD]: ["bane"] }) };
  // No old side: the reasons of a list that can be full.
  expect(Object.fromEntries(at(learned).locks(BARD))).toEqual({ sleep: known, "charm-person": known, bane: known });
  const half = at(learned).pick(BARD, { old: "sleep" });
  const locks = { sleep: "This is the spell you replace.", "charm-person": known, bane: known };
  expect(Object.fromEntries(at(half).locks(BARD))).toEqual(locks);
  // The new side has no lock.
  expect(Object.fromEntries(at(replace(BARD, "sleep", "shatter", learned)).locks(BARD))).toEqual(locks);
});

test("the locks of New invocation on a full list: the reason of the builder for one that the character cannot take", () => {
  const warlock = character("warlock", 5, {
    "class/warlock/warlock-cantrips-known": ["eldritch-blast"],
    [INVOCATIONS]: ["agonizing-blast", "devils-sight", "beast-speech"],
  });
  const { first, at, replace } = popup(warlock, "warlock");
  const locks = at(at(first).pick(INVOCATIONS, { old: "agonizing-blast" })).locks(INVOCATIONS);
  expect(locks.get("agonizing-blast")).toBe("This is the invocation you replace.");
  expect(locks.get("devils-sight")).toBe("You know this invocation already.");
  expect(locks.get("thirsting-blade")).toBe("You must have Pact Boon: Pact of the Blade.");
  expect(locks.has("eldritch-sight")).toBe(false);
  expect(at(replace(INVOCATIONS, "agonizing-blast", "eldritch-sight")).picks(INVOCATIONS)).toEqual(["devils-sight", "beast-speech", "eldritch-sight"]);
});

test("Agonizing Blast replaced with Devil's Sight, and a spell at the same level: one of each kind", () => {
  const warlock = character("warlock", 2, {
    "class/warlock/warlock-cantrips-known": ["eldritch-blast"],
    [INVOCATIONS]: ["agonizing-blast"],
    [WARLOCK]: ["charm-person"],
  });
  const { first, at, replace } = popup(warlock, "warlock");
  const one = replace(INVOCATIONS, "agonizing-blast", "devils-sight");
  expect(at(one).lists.map(({ kind, closed }) => [kind, closed])).toEqual([
    ["spell", false],
    ["invocation", false],
  ]);
  const two = replace(WARLOCK, "charm-person", "hold-person", one);
  expect([at(two).picks(INVOCATIONS), at(two).picks(WARLOCK)]).toEqual([["devils-sight"], ["hold-person"]]);
  // Each list had one pick, so it left the record and came back at the end. Without the replacements, it is in its place.
  const back = at(at(two).keep(INVOCATIONS)).keep(WARLOCK);
  expect(back).toEqual(first);
});

test("Keep the old spell, or another spell on one side: the draft as without the first replacement, with the new picks", () => {
  const { first, at, replace } = popup(character("bard", 2, { [BARD]: ["bane", "sleep", "charm-person"] }), "bard");
  const learned = pick(replace(BARD, "sleep", "shatter").entity, { [BARD]: ["heroism"] });
  const draft = { ...replace(BARD, "sleep", "shatter"), entity: learned };
  const plain = pick(first.entity, { [BARD]: ["heroism"] });
  expect(at(draft).keep(BARD)).toEqual({ entity: plain, replacements: [] });
  const { path, kind } = at(draft).list(BARD);
  expect(at(draft).pick(BARD, { old: "bane" })).toEqual({
    entity: pick(engine2014().deselect(plain, path, "bane"), { [BARD]: ["shatter"] }),
    replacements: [{ kind, path, old: "bane", next: "shatter" }],
  });
  expect(at(at(draft).pick(BARD, { next: "invisibility" })).picks(BARD)).toEqual(["bane", "charm-person", "heroism", "invisibility"]);
});

test("a new side that becomes a new pick of the level is no new side any more", () => {
  const { first, at, replace } = popup(character("bard", 2, { [BARD]: ["sleep"] }), "bard");
  const half = at(first).pick(BARD, { next: "shatter" });
  expect(half.entity).toBe(first.entity);
  expect(at(half).list(BARD).next).toBe("shatter");
  const learned = { ...half, entity: pick(half.entity, { [BARD]: ["shatter"] }) };
  expect(at(learned).list(BARD).next).toBeNull();
  // The old side is then one side of two.
  expect(at(learned).pick(BARD, { old: "sleep" })).toMatchObject({ entity: learned.entity, replacements: [{ old: "sleep", next: null }] });
  // It leaves the draft, so it does not come back with the removal of the new pick.
  expect(at(learned).kept()).toMatchObject([{ old: null, next: null }]);
  expect(at(half).kept()).toBe(half.replacements);
  const made = replace(BARD, "sleep", "shatter");
  expect(at(made).kept()).toBe(made.replacements);
});

test("Book of Ancient Secrets with the ritual Alarm: the question lists Alarm, and its rituals come back with it", () => {
  const warlock = character("warlock", 5, {
    "class/warlock/levels/level-3/pact-boon": ["pact-of-the-tome"],
    [INVOCATIONS]: ["book-of-ancient-secrets", "beast-speech"],
    [RITUALS]: ["alarm", "identify"],
  });
  const { first, at, replace } = popup(warlock, "warlock");
  const rows = [{ place: "Spells", selection: "Book of Ancient Secrets Rituals", picks: ["Alarm", "Identify"] }];
  const question = { goes: "Book of Ancient Secrets", comes: "Devil's Sight", rows };
  // One side takes nothing. The second side asks, whichever it is.
  expect(at(first).question(INVOCATIONS, { old: "book-of-ancient-secrets" })).toBeNull();
  expect(at(at(first).pick(INVOCATIONS, { old: "book-of-ancient-secrets" })).question(INVOCATIONS, { next: "devils-sight" })).toEqual(question);
  const comes = at(at(first).pick(INVOCATIONS, { next: "devils-sight" }));
  expect(comes.question(INVOCATIONS, { old: "book-of-ancient-secrets" })).toEqual(question);
  expect(comes.question(INVOCATIONS, { old: "beast-speech" })).toBeNull();
  const gone = replace(INVOCATIONS, "book-of-ancient-secrets", "devils-sight");
  expect(at(gone).picks(RITUALS)).toBeUndefined();
  expect(at(gone).keep(INVOCATIONS)).toEqual(first);
  // The rituals are gone already, so another new side and the way back take nothing.
  expect(at(gone).question(INVOCATIONS, { next: "eldritch-sight" })).toBeNull();
  expect(at(gone).question(INVOCATIONS, null)).toBeNull();
  // As the new invocation, the book gives its rituals as a choice of the level.
  const other = popup(at(gone).after.entity, "warlock");
  const book = other.replace(INVOCATIONS, "devils-sight", "book-of-ancient-secrets");
  expect(choice(other.at(book).choices, RITUALS).selection).toMatchObject({ max: 2, remaining: 2 });
  // Its rituals go with it, and also when it is picked again for another old side.
  const chosen = other.at({ ...book, entity: pick(book.entity, { [RITUALS]: ["alarm"] }) });
  const alarm = [{ ...rows[0], picks: ["Alarm"] }];
  const goes = "Book of Ancient Secrets";
  expect(chosen.question(INVOCATIONS, { next: "eldritch-sight" })).toEqual({ goes, comes: "Eldritch Sight", rows: alarm });
  expect(chosen.question(INVOCATIONS, null)).toEqual({ goes, comes: "Devil's Sight", rows: alarm });
  expect(chosen.question(INVOCATIONS, { old: "beast-speech" })).toEqual({ goes: "Beast Speech", comes: goes, rows: alarm });
});

test("a new side that the engine refuses goes back to none, with the message of the engine", () => {
  const { first, at } = popup(character("warlock", 5, { [INVOCATIONS]: ["devils-sight"] }), "warlock");
  const half = at(first).pick(INVOCATIONS, { old: "devils-sight" });
  const { refused, ...draft } = at(half).pick(INVOCATIONS, { next: "thirsting-blade" });
  expect(refused).toContain("Pact of the Blade");
  expect(draft).toEqual(half);
});

const PACK = "Replacement Pack";
const CHA = "~:cha";
const pack = {
  [PACK]: {
    "~:orcpub.dnd.e5/classes": {
      "~:rune-singer": {
        "~:key": "~:rune-singer",
        "~:name": "Rune Singer",
        "~:option-pack": PACK,
        "~:hit-die": 8,
        "~:profs": { "~:save": { [CHA]: true } },
        "~:spellcasting": {
          "~:level-factor": 1,
          "~:known-mode": "~:schedule",
          "~:spells-known": { "~i1": 2, "~i2": 1, "~i3": 1 },
          "~:spell-list-kw": "~:bard",
          "~:ability": CHA,
        },
      },
    },
    "~:orcpub.dnd.e5/subclasses": {
      "~:spell-blade": casterSubclass("spell-blade", "Spell Blade", "fighter", PACK),
    },
  },
} as unknown as Homebrew;

test("a homebrew class with a list of known spells has a replacement", () => {
  const content = { homebrew: pack };
  const plain = character("rune-singer", 2, {}, content);
  // The engine puts the pack in the name of the class, and thus in the key of the list.
  const list = "class/rune-singer/rune-singer-replacement-pack-spells-known";
  const { at, replace } = popup(pick(plain, { [list]: ["sleep", "bane"] }, content), "rune-singer", content);
  expect(at(replace(list, "sleep", "shatter")).picks(list)).toEqual(["bane", "shatter"]);
});

test("a homebrew subclass with two lists of known spells: a replacement in one list closes the other", () => {
  const content = { homebrew: pack };
  const archetype = "class/fighter/levels/level-3/martial-archetype";
  const school = `${archetype}/spell-blade/abjuration-or-evocation-spells-known`;
  const any = `${archetype}/spell-blade/spells-known-any-school`;
  const fighter = character("fighter", 3, { [archetype]: ["spell-blade"], [school]: ["alarm", "shield"], [any]: ["sleep"] }, content);
  const { first, at, replace } = popup(fighter, "fighter", content);
  expect(paths(at(first).lists).sort()).toEqual([
    ["spell", school],
    ["spell", any],
  ]);
  const draft = at(replace(any, "sleep", "grease"));
  expect([draft.picks(school), draft.picks(any)]).toEqual([["alarm", "shield"], ["grease"]]);
  expect([draft.list(any).closed, draft.list(school).closed]).toEqual([false, true]);
  // The new spells of the level are in the other list, which locks Sleep only when it has it.
  expect(choice(draft.choices, school).locked.size).toBe(0);
});

test("a homebrew subclass offers the spells of each level that the character has, as new spells and as replacements (ORC-612)", () => {
  const content = { homebrew: pack };
  const archetype = "class/fighter/levels/level-3/martial-archetype";
  const any = `${archetype}/spell-blade/spells-known-any-school`;
  const { first, at } = popup(character("fighter", 7, { [archetype]: ["spell-blade"], [any]: ["sleep"] }, content), "fighter", content);
  const draft = at(first);
  const levels = ({ options }: { options: { spellLevel?: number }[] }) => [...new Set(options.map((o) => o.spellLevel))];
  expect(levels(choice(draft.choices, any).selection)).toEqual([1, 2]);
  expect(levels(draft.list(any))).toEqual([1, 2]);
});
