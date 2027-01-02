import { ACCENT_COLORS } from "@orc-alchemy/ui";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { engine2014, loadEngine2014 } from "../engine/engine-2014.ts";
import { sheetOf } from "../engine/sheet.ts";
import { bonusStr } from "../engine/sheet-text.ts";
import { strictCharacter } from "../engine/test-characters.ts";
import { statusFields } from "../engine/test-play.ts";
import { TAPE_KEY } from "../state/notebook-preferences.ts";
import { CharacterSheet } from "./CharacterSheet.tsx";
import { balance, movedParts } from "./sheet-columns.ts";
import { expectedOf, playMocks, renderAtWidth, sheet, sheetTestHooks } from "./test-sheet.ts";

sheetTestHooks();
afterEach(() => localStorage.clear());

test("renders the key values of a sheet", () => {
  render(<CharacterSheet sheet={sheet} />);
  expect(screen.getByRole("heading", { level: 1, name: "Brannor Ironfist" })).toBeTruthy();
  expect(screen.getByLabelText("Class").textContent).toBe("Fighter 3 (Champion)");
  expect(screen.getByLabelText("Armor Class").textContent).toBe("19");
  expect(screen.getByLabelText("Hit Points").textContent).toBe("28 / 28");
  expect(screen.getByLabelText("Initiative").textContent).toBe("+0");
  expect(screen.getByLabelText("STR").textContent).toBe("16+3");
  expect(screen.getByLabelText("INT").textContent).toBe("8−1");
  expect(within(screen.getByText("+5 Athletics").closest("li")!).getByRole("img", { name: "Proficient" })).toBeTruthy();
  expect(within(screen.getByText("−1 History").closest("li")!).queryByRole("img")).toBeNull();
  expect(screen.getByLabelText("Tools").textContent).toBe("Smith's Tools (+2)");
  // A race with only a cantrip is one line, not boxes and a table (ORC-176).
  expect(within(screen.getByRole("group", { name: "Spellcasting" })).getByRole("listitem").textContent).toBe("Guidance (Hill Dwarf, WIS, DC 11, +3)");
  expect(screen.getByText("Second Wind")).toBeTruthy();
  expect(screen.getByText("Hates boats")).toBeTruthy();
});

test("a weapon attack shows its damage dice, or the damage modifier for a weapon with no dice (ORC-105)", () => {
  const longsword = { ...sheet.weaponAttacks[0], damage: { dice: "1d8+3", type: "Slashing" }, versatileDamage: "1d10+3" };
  const net = { ...sheet.weaponAttacks[0], key: "net", name: "Net" };
  render(<CharacterSheet sheet={{ ...sheet, weaponAttacks: [longsword, net] }} />);
  const table = screen.getByRole("table", { name: "Weapon attacks" });
  expect(within(table).getByRole("columnheader", { name: "Damage" })).toBeTruthy();
  expect(within(within(table).getByRole("row", { name: /^Longsword / })).getAllByRole("cell")[2].textContent).toBe("1d8+3 Slashing (1d10+3 two-handed)");
  expect(within(within(table).getByRole("row", { name: /^Net / })).getAllByRole("cell")[2].textContent).toBe("+3");
  cleanup();

  // With no dice, as before the sheet content loads, the column is the damage modifier.
  render(<CharacterSheet sheet={sheet} />);
  expect(within(screen.getByRole("table", { name: "Weapon attacks" })).getByRole("columnheader", { name: "Damage modifier" })).toBeTruthy();
});

test("Attacks says which rolls are a critical hit with weapons, only when it is not 20 alone (ORC-593)", () => {
  const { rerender } = render(<CharacterSheet sheet={sheet} />);
  expect(screen.queryByLabelText("Critical Hit with Weapons")).toBeNull();
  // An empty list would still take the gap of the box.
  expect(screen.getByRole("group", { name: "Attacks" }).querySelector("dl")).toBeNull();
  rerender(<CharacterSheet sheet={{ ...sheet, criticalHitMinimum: 19 }} />);
  expect(screen.getByLabelText("Critical Hit with Weapons").textContent).toBe("19 or 20 on the d20");
  rerender(<CharacterSheet sheet={{ ...sheet, criticalHitMinimum: 18 }} />);
  expect(screen.getByLabelText("Critical Hit with Weapons").textContent).toBe("18 to 20 on the d20");
});

test("a magical damage type is in color in Attacks and in Defenses, and a name is ink (ORC-649)", () => {
  const colors = (part: HTMLElement) =>
    [...part.querySelectorAll<HTMLElement>("[style*='--damage-']")].map((word) => [word.textContent, word.style.getPropertyValue("--damage")]);
  const longsword = { ...sheet.weaponAttacks[0], damage: { dice: "1d8+3", type: "Slashing" } };
  const fireBolt = { key: "fire-bolt", name: "Fire Bolt", attackBonus: 5, save: null, damage: { dice: "2d10", type: "Fire" }, beams: null };
  const defenses = { resistances: ["Fire", "Bludgeoning"], immunities: ["Poison"], conditionImmunities: ["Poisoned"], vulnerabilities: ["Cold"] };
  render(<CharacterSheet sheet={{ ...sheet, weaponAttacks: [longsword], cantripAttacks: [fireBolt], ...defenses }} />);
  const row = screen.getByRole("row", { name: /^Fire Bolt / });
  expect(row.querySelectorAll("td")[2].textContent).toBe("2d10 Fire");
  expect(colors(screen.getByRole("table", { name: "Weapon and spell attacks" }))).toEqual([["Fire", "var(--damage-fire)"]]);
  expect(colors(row.querySelector("td")!)).toEqual([]);
  expect(screen.getByLabelText("Resistances").textContent).toBe("Fire, Bludgeoning");
  expect(colors(screen.getByRole("group", { name: "Defenses" }))).toEqual([
    ["Fire", "var(--damage-fire)"],
    ["Poison", "var(--damage-poison)"],
    ["Cold", "var(--damage-cold)"],
  ]);
});

test("the attacks table has no Proficient? column: a tag marks a weapon that is not proficient, at all widths (ORC-485)", () => {
  const club = { ...sheet.weaponAttacks[0], key: "club", name: "Club", proficient: false };
  render(<CharacterSheet sheet={{ ...sheet, weaponAttacks: [sheet.weaponAttacks[0], club] }} />);
  const table = within(screen.getByRole("table", { name: "Weapon attacks" }));
  expect(table.getAllByRole("columnheader").map((header) => header.textContent)).toEqual(["Name", "To hit", "Damage modifier"]);
  expect(table.getByRole("row", { name: /^Club / }).querySelector("td")?.textContent).toBe("Club not proficient");
  expect(table.getByRole("row", { name: new RegExp(`^${sheet.weaponAttacks[0].name} `) }).querySelector("td")?.textContent).toBe(sheet.weaponAttacks[0].name);
});

test("the off-hand note gives the off-hand damage with dice, and the off-hand modifier without them (ORC-485)", async () => {
  const handaxe = { ...sheet.weaponAttacks[0], key: "handaxe", name: "Handaxe", offHandDamageModifier: 0 };
  render(<CharacterSheet sheet={{ ...sheet, weaponAttacks: [{ ...handaxe, damage: { dice: "1d6+3", type: "Slashing" }, offHandDamage: "1d6" }] }} />);
  const damage = () => within(screen.getByRole("row", { name: /^Handaxe / })).getAllByRole("cell")[2].textContent;
  expect(damage()).toBe("1d6+3 Slashing (off-hand 1d6)");
  cleanup();

  render(<CharacterSheet sheet={{ ...sheet, weaponAttacks: [handaxe] }} />);
  expect(damage()).toBe("+3 (off-hand +0)");
  cleanup();

  // toSheet gives the off-hand damage from the dice of the weapon: the handaxe of fighter-20.
  render(<CharacterSheet sheet={sheetOf(strictCharacter("fighter-20"))} />);
  expect(damage()).toBe("1d6+5 Slashing (off-hand 1d6)");
});

test("omits empty sections", () => {
  render(<CharacterSheet sheet={{ ...sheet, name: null, spellcasting: null, darkvision: 0 }} />);
  expect(screen.getByRole("heading", { level: 1, name: "Unnamed character" })).toBeTruthy();
  expect(screen.queryByRole("group", { name: "Spellcasting" })).toBeNull();
  expect(screen.queryByRole("heading", { name: "Equipment" })).toBeNull();
  expect(screen.queryByLabelText("Darkvision")).toBeNull();
});

// The theme spec, "Not on the sheet in M8": the record keeps these, and the sheet does not show them.
test("does not show the player, XP, alignment, faction, images, appearance or personality", () => {
  render(
    <CharacterSheet
      sheet={{
        ...sheet,
        playerName: "Ana",
        factionName: "Harpers",
        portrait: "https://example.com/p.png",
        factionImage: "https://example.com/f.png",
        details: { ...sheet.details, personalityTraits: ["Brave"], ideals: "Honor", bonds: "Kin", flaws: "Pride", description: "Tall", hair: "Red" },
      }}
    />,
  );
  for (const label of ["Player", "XP", "Alignment", "Faction", "Personality Traits", "Ideals", "Bonds", "Flaws", "Description", "Hair"]) {
    expect(screen.queryByLabelText(label)).toBeNull();
  }
  for (const text of ["Ana", "900", "Lawful Good", "Harpers", "Brave", "Honor", "Kin", "Pride", "Tall", "Red"]) {
    expect(screen.queryByText(text)).toBeNull();
  }
  expect(screen.queryByRole("img", { name: /Portrait|Faction/ })).toBeNull();
});

// On-screen spot checks against the oracle's built values (ORC-48 done-when).
test.each(["fighter-20", "wizard-20"])("%s shows its expected.json values", (name) => {
  const built = expectedOf(name);
  render(<CharacterSheet sheet={sheetOf(strictCharacter(name))} />);

  expect(screen.getByRole("heading", { level: 1, name: built["character-name"] })).toBeTruthy();
  expect(screen.getByLabelText("Hit Points").textContent).toBe(`${built["max-hit-points"]} / ${built["max-hit-points"]}`);
  expect(screen.getByLabelText("Proficiency Bonus").textContent).toBe(bonusStr(built["proficiency-bonus"]));
  expect(screen.getByLabelText("Passive Perception").textContent).toBe(String(built["passive-perception"]));
  for (const ability of ["str", "dex", "con", "int", "wis", "cha"]) {
    const key = `orcpub.dnd.e5.character/${ability}`;
    expect(screen.getByLabelText(ability.toUpperCase()).textContent).toBe(`${built.abilities[key]}${bonusStr(built["ability-bonuses"][key])}`);
  }
  expect(screen.getByText(`${bonusStr(built["skill-bonuses"].perception)} Perception`)).toBeTruthy();
  const worn = built["armor-class-with-armor"].find(
    (o: { armor: string | null; shield: string | null }) => o.armor === built["worn-armor"] && o.shield === built["wielded-shield"],
  );
  expect(screen.getByLabelText("Armor Class").textContent).toBe(String(worn.ac));
  const acRows = within(screen.getByRole("table", { name: "Armor class options" }))
    .getAllByRole("row")
    .slice(1);
  // The AC cell keeps the width of its bold form with a hidden copy, so read the text that shows.
  expect(acRows.map((row) => Number(row.lastElementChild?.querySelector("span > span:not([aria-hidden])")?.textContent))).toEqual(
    built["armor-class-with-armor"].map((o: { ac: number }) => o.ac),
  );
});

test("layout F: header details, hit dice, empty death saves, and HP as current / max", () => {
  render(<CharacterSheet sheet={{ ...sheet, currentHitPoints: 20 }} />);
  expect(screen.getByLabelText("Background").textContent).toBe("Soldier");
  expect(screen.getByLabelText("Race").textContent).toBe("Dwarf (Hill Dwarf)");
  // A long value is truncated; a hover shows the whole value.
  expect(screen.getByLabelText("Race").title).toBe("Dwarf (Hill Dwarf)");
  expect(screen.getByLabelText("Hit Points").textContent).toBe("20 / 28");
  expect(screen.getByLabelText("Temporary").textContent).toBe("");
  // Without play, the Hit dice box is not a button: it shows the dice left / the dice of each die size.
  expect(screen.getByRole("group", { name: "Hit dice" }).textContent).toBe("3 / 3d10");
  expect(screen.getByRole("img", { name: "Successes: 0 of 3" })).toBeTruthy();
  expect(screen.getByRole("img", { name: "Failures: 0 of 3" })).toBeTruthy();
  expect(screen.getByLabelText("Inspiration").textContent).toBe("");
});

test("an empty background or race shows a muted dash on a rule of a minimum width (ORC-485)", () => {
  render(<CharacterSheet sheet={{ ...sheet, background: null, race: null, subrace: null }} />);
  for (const label of ["Background", "Race"]) {
    const value = screen.getByLabelText(label);
    expect([value.textContent, value.title, value.className.includes("text-ink-muted"), value.className.includes("min-w-24")]).toEqual(["—", "", true, true]);
  }
});

test("a character with no class shows with play: the class line, the hit points and the hit dice are empty (ORC-342)", async () => {
  await loadEngine2014();
  const entity = engine2014().emptyCharacter();
  const play = playMocks();
  render(<CharacterSheet sheet={sheetOf({ entity })} play={play} />);
  // An empty header value shows a muted dash (ORC-485).
  expect(screen.getByLabelText("Class", { exact: true }).textContent).toBe("—");
  // The engine gives 1 for the maximum with no class: the box shows no number and has no popup, also for the
  // temporary hit points.
  expect(screen.getByRole("group", { name: "Hit Points" }).textContent).toBe("");
  expect(screen.getByRole("group", { name: "Temporary" }).textContent).toBe("");
  expect(screen.queryByRole("button", { name: /hit points/i })).toBeNull();
  expect(screen.queryByRole("button", { name: /^Hit dice/ })).toBeNull();
  // The other play controls stay.
  expect(screen.getByRole("button", { name: "Inspiration" })).toBeTruthy();
});

test("under 720px the sheet is in tabs: Stats, Spells, Features and More, under the header", () => {
  renderAtWidth(390, <CharacterSheet sheet={sheet} />);
  const tabs = screen.getByRole("tablist", { name: "Sheet sections" });
  expect(
    within(tabs)
      .getAllByRole("tab")
      .map((tab) => tab.textContent),
  ).toEqual(["Stats", "Spells", "Features", "Gear & notes"]);
  expect(screen.getByRole("heading", { level: 1, name: "Brannor Ironfist" })).toBeTruthy();
  expect(screen.getByLabelText("Race").textContent).toBe("Dwarf (Hill Dwarf)");

  // Stats is open first: the vitals, the attacks, then the ability column.
  let panel = screen.getByRole("tabpanel");
  expect(within(panel).getByLabelText("Armor Class").textContent).toBe("19");
  expect(within(panel).getByRole("group", { name: "Attacks" })).toBeTruthy();
  expect(within(panel).getByLabelText("STR").textContent).toBe("16+3");
  expect(within(panel).getByLabelText("Passive Perception").textContent).toBe("11");
  expect(screen.queryByText("Second Wind")).toBeNull();

  fireEvent.click(within(tabs).getByRole("tab", { name: "Spells" }));
  expect(within(screen.getByRole("tabpanel")).getByRole("group", { name: "Spellcasting" })).toBeTruthy();

  // The Features tab holds the box "Features & traits", with its own tab row and the panel of its open tab (ORC-472).
  fireEvent.click(within(tabs).getByRole("tab", { name: "Features" }));
  expect(within(screen.getByRole("tabpanel", { name: "Features" })).getByText("Second Wind")).toBeTruthy();
  expect(within(screen.getByRole("tabpanel", { name: "All" })).getByText("Second Wind")).toBeTruthy();

  fireEvent.click(within(tabs).getByRole("tab", { name: "Gear & notes" }));
  panel = screen.getByRole("tabpanel");
  expect(within(panel).getByRole("group", { name: "Equipment" })).toBeTruthy();
  expect(within(panel).getByLabelText("Tools").textContent).toBe("Smith's Tools (+2)");
  expect(within(panel).getByLabelText("Resistances").textContent).toBe("poison");
  expect(within(panel).getByRole("group", { name: "AC by armor" })).toBeTruthy();
  expect(within(panel).getByText("Hates boats")).toBeTruthy();
});

test("a tab with nothing in it does not show: no Spells tab for a non-caster, no Features tab without features", () => {
  renderAtWidth(390, <CharacterSheet sheet={{ ...sheet, spellcasting: null, features: { ...sheet.features, actions: [] } }} />);
  expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["Stats", "Gear & notes"]);
});

test("at 720px and wider, and in the builder preview, the sheet has no tabs", () => {
  // The only tab list is the tab row of the box "Features & traits" (ORC-472).
  renderAtWidth(720, <CharacterSheet sheet={sheet} />);
  expect(screen.queryByRole("tablist", { name: "Sheet sections" })).toBeNull();
  expect(screen.getByText("Second Wind")).toBeTruthy();
  cleanup();
  renderAtWidth(390, <CharacterSheet sheet={sheet} preview />);
  expect(screen.queryByRole("tablist", { name: "Sheet sections" })).toBeNull();
});

test("with play, the status text and the concentration note show in the toast, not in the vitals panel (ORC-326)", () => {
  const onDismissNote = vi.fn();
  const play = { ...playMocks(), status: "24 damage.", statusKey: 1, concentrationNote: { spell: "bless", dc: 12 }, onDismissNote };
  render(<CharacterSheet sheet={{ ...sheet, concentration: "bless" }} play={play} />);
  const toast = document.querySelector(".ui-toast")!;
  // The toast is out of the sheet, at the end of the body, so it takes no space in the vitals panel.
  expect(toast.parentElement).toBe(document.body);
  expect(screen.getByRole("article").querySelector("[role=status]")).toBeNull();
  expect(toast.querySelector("[data-toast-status]")?.textContent).toBe("24 damage.");
  const note = screen.getByRole("status", { name: "Concentration note" });
  expect(note.textContent).toBe("Concentration on Bless: Constitution save, DC 12.");
  fireEvent.click(screen.getByRole("button", { name: "Dismiss the concentration note" }));
  expect(onDismissNote).toHaveBeenCalledOnce();
});

test("without play, as a read-only sheet, there is no toast (ORC-326)", () => {
  render(<CharacterSheet sheet={sheet} />);
  expect(document.querySelector(".ui-toast")).toBeNull();
});

/** The cells of each row of a table, as text. */
const rowTexts = (table: HTMLElement) =>
  within(table)
    .getAllByRole("row")
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole("cell")
        .map((cell) => cell.textContent),
    );

test("a character with only attack cantrips shows the Attacks box: Sacred Flame of the Life cleric 9, as the fork gives it (ORC-497)", async () => {
  await loadEngine2014();
  const cleric = sheetOf(strictCharacter("life-cleric-9"));
  expect(cleric.weaponAttacks).toEqual([]);
  // The engine gives the Cleric the spell save DC 15. Sacred Flame is a Dexterity save, 2d8 at 9th level. Guidance,
  // Light and Spare the Dying are not attacks.
  expect(cleric.spellcasting?.casters[0]?.saveDc).toBe(15);
  render(<CharacterSheet sheet={{ ...cleric, ...statusFields({ conditions: ["restrained"] }) }} />);
  const table = within(screen.getByRole("group", { name: "Attacks" })).getByRole("table", { name: "Spell attacks" });
  expect(
    within(table)
      .getAllByRole("columnheader")
      .map((header) => header.textContent),
  ).toEqual(["Name", "To hit", "Damage"]);
  expect(rowTexts(table)).toEqual([["Sacred Flame", "DEX DC 15", "2d8 Radiant"]]);
  // A save is the roll of the target: no disadvantage mark.
  expect(within(table).queryAllByRole("img", { name: /^Disadvantage/ })).toEqual([]);
});

test("weapon rows come first, then the attack cantrips; a spell attack roll has the disadvantage mark (ORC-497)", () => {
  const warlock = sheetOf(strictCharacter("warlock-10-drow"));
  render(<CharacterSheet sheet={{ ...warlock, ...statusFields({ conditions: ["restrained"] }) }} />);
  const table = screen.getByRole("table", { name: "Weapon and spell attacks" });
  const weapons = warlock.weaponAttacks.map((weapon) => weapon.name);
  expect(weapons.length).toBeGreaterThan(0);
  const rows = rowTexts(table);
  expect(rows.map((cells) => cells[0])).toEqual([...weapons, "Eldritch Blast"]);
  // The Warlock's spell attack bonus is +7; at 10th level Eldritch Blast makes two beams of 1d10.
  expect(rows.at(-1)).toEqual(["Eldritch Blast", "+6Dis", "1d10+2 Force (2 beams)"]);
  expect(within(table).getAllByRole("img", { name: "Disadvantage: Restrained" })).toHaveLength(rows.length);
});

test("a condition or exhaustion that gives disadvantage on attack rolls marks each weapon row, with its causes as the name (ORC-500)", () => {
  const { rerender } = render(<CharacterSheet sheet={{ ...sheet, ...statusFields({ conditions: ["restrained"] }) }} />);
  const marks = () =>
    within(screen.getByRole("table", { name: "Weapon attacks" }))
      .queryAllByRole("img", { name: /^Disadvantage/ })
      .map((mark) => mark.getAttribute("aria-label"));
  expect(marks()).toEqual(sheet.weaponAttacks.map(() => "Disadvantage: Restrained"));
  rerender(<CharacterSheet sheet={{ ...sheet, ...statusFields({ conditions: ["poisoned"], exhaustion: 3 }) }} />);
  expect(marks()).toEqual(sheet.weaponAttacks.map(() => "Disadvantage: Poisoned, Exhaustion"));
  rerender(<CharacterSheet sheet={{ ...sheet, ...statusFields({ conditions: ["charmed"], exhaustion: 0 }) }} />);
  expect(marks()).toEqual([]);
});

test("movedParts moves the last parts first, and takes the count with the nearest column bottoms (ORC-498)", () => {
  // Left 1000 and three parts of 100 (gap 10) against a right column of 800: two parts move (1110 to 1020).
  expect(movedParts({ leftFixed: 1000, rightFixed: 800, parts: [100, 100, 100], gap: 10 })).toBe(2);
  // A right column that is already the taller one gets no part.
  expect(movedParts({ leftFixed: 500, rightFixed: 900, parts: [100, 100], gap: 10 })).toBe(0);
  // A tie (110 each way) keeps the part where it is.
  expect(movedParts({ leftFixed: 500, rightFixed: 500, parts: [100], gap: 10 })).toBe(0);
  expect(movedParts({ leftFixed: 1000, rightFixed: 0, parts: [], gap: 10 })).toBe(0);
  // The order is fixed: a tall last part moves alone when that is the nearest (860 to 910).
  expect(movedParts({ leftFixed: 800, rightFixed: 700, parts: [50, 200], gap: 10 })).toBe(1);
});

test("balance chooses the Equipment columns with the nearer column bottoms, and two columns on a tie (ORC-498)", () => {
  // Two columns make the left column shorter (950 against 1200); with one moved part the bottoms are 60 apart (950, 1010).
  expect(balance({ leftFixed: 950, rightFixed: 900, parts: [100], gap: 10 }, 1200)).toEqual({ moved: 1, equipmentColumns: 2 });
  // A right column that is taller than the left column with one Equipment column: one column, nothing moves.
  expect(balance({ leftFixed: 1400, rightFixed: 2000, parts: [100, 100], gap: 10 }, 1700)).toEqual({ moved: 0, equipmentColumns: 1 });
  // The same difference in the two layouts (100 under each) gives two columns.
  expect(balance({ leftFixed: 1100, rightFixed: 1000, parts: [], gap: 10 }, 900)).toEqual({ moved: 0, equipmentColumns: 2 });
});

const groupName = (group: Element) => document.getElementById(group.getAttribute("aria-labelledby") ?? "")?.textContent ?? "";

/** Gives each part of layout F a height, as jsdom has no layout: a group from `heights` (100 if not there), and another element the sum of its children. */
function stubHeights(heights: Record<string, number>) {
  const heightOf = (element: Element): number => {
    if (element.getAttribute("role") === "group") return heights[groupName(element)] ?? 100;
    return [...element.children].reduce((sum, child) => sum + heightOf(child), 0);
  };
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    return { height: heightOf(this) } as DOMRect;
  });
}

test("the last parts of the left column move under a shorter right column, and a play change does not move them back (ORC-498)", () => {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(960);
  stubHeights({ Equipment: 2000 });
  const play = playMocks();
  const { rerender } = render(<CharacterSheet sheet={sheet} play={play} characterId="a" />);
  const column = (name: string) => screen.getByRole("group", { name }).closest("[data-sheet-column]")?.getAttribute("data-sheet-column");
  const movable = ["Other proficiencies & languages", "Defenses", "AC by armor"];
  expect(movable.map(column)).toEqual(["right", "right", "right"]);
  // The moved parts keep their order, after Notes.
  const order = () => [...document.querySelectorAll('[data-sheet-column="right"] [role="group"]')].map(groupName);
  expect(order().filter((name) => movable.includes(name))).toEqual(movable);

  // A play change with other heights decides nothing.
  stubHeights({ Equipment: 10 });
  rerender(<CharacterSheet sheet={{ ...sheet, ...statusFields({ conditions: ["poisoned"] }) }} play={play} characterId="a" />);
  expect(movable.map(column)).toEqual(["right", "right", "right"]);

  // A change of level decides again.
  rerender(
    <CharacterSheet
      sheet={{ ...sheet, ...statusFields({ conditions: ["poisoned"] }), classes: [{ ...sheet.classes[0]!, level: 4 }] }}
      play={play}
      characterId="a"
    />,
  );
  expect(movable.map(column)).toEqual(["left", "left", "left"]);
});

const strips = (root: ParentNode) => root.querySelectorAll(".ui-tape").length;
const tabLine = (root: ParentNode) => root.querySelector(".ui-tab-row")?.getAttribute("data-line");

test("tape is on Attacks, Spellcasting, Features & traits, Equipment and the details box, and under the open tab (ORC-646)", () => {
  const wizard = strictCharacter("wizard-5");
  const { container } = render(<CharacterSheet sheet={sheetOf(wizard)} />);
  for (const name of ["Attacks", "Spellcasting", "Features & traits", "Equipment"]) {
    expect(strips(screen.getByRole("group", { name })), name).toBe(1);
  }
  // The fifth strip is on the box with the class, the background and the race.
  expect(strips(container)).toBe(5);
  expect(tabLine(container)).toBe("tape");
  expect(container.querySelector("article")?.style.getPropertyValue("--tape")).toContain(ACCENT_COLORS.blue.tape);
});

test("with the tape turned off in Preferences, the sheet has no strip, and the open tab has the ink line (ORC-646)", () => {
  localStorage.setItem(TAPE_KEY, "off");
  const { container } = render(<CharacterSheet sheet={sheetOf(strictCharacter("wizard-5"))} />);
  expect(strips(container)).toBe(0);
  expect(tabLine(container)).toBe("ink");
});
