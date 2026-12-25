// The AC pick and the worn pair together: a pick in the menu of the armor class equips the pair, and a stored AC pick of a
// saved character counts as the worn pair.
import { expect, test } from "vitest";
import { fighter, inventoryTestHooks, withItem, withWorn } from "../components/test-inventory.tsx";
import { withAcPick } from "../components/test-sheet.ts";
import { acMenu } from "../engine/ac-pick.ts";
import { evaluationOf, type PlayedEntity } from "../engine/character-2014.ts";
import type { AcPick } from "../engine/play.ts";
import { sheetOf } from "../engine/sheet.ts";
import { equipPair, swapToast } from "./equipped.ts";

inventoryTestHooks();

const checkedOf = (character: PlayedEntity) => acMenu(sheetOf(character).armorClassOptions).checked;
const wornOf = ({ entity }: PlayedEntity) => {
  const { wornArmor, shield } = evaluationOf(entity).built;
  return { armor: wornArmor, shield };
};
const pick = (character: PlayedEntity, pair: AcPick) => {
  const { entity, status } = equipPair(evaluationOf(character.entity), pair);
  return { character: { ...character, entity }, status };
};

test("a stored AC pick with nothing worn is the worn pair; a pick of a pair that is not in the table gives the best pair", () => {
  expect(wornOf(withAcPick(fighter(), { armor: "chain-mail", shield: "shield" }))).toEqual({ armor: "chain-mail", shield: "shield" });
  const best = wornOf(withAcPick(fighter()));
  expect(best).toEqual({ armor: "plate", shield: "shield" });
  expect(wornOf(withAcPick(fighter(), { armor: "leather", shield: null }))).toEqual(best);
});

test("given Chain mail and a Shield equipped, a pick of Leather armor equips Leather and no shield; the record has the worn armor, and the toast names the two armors", () => {
  const character = withWorn(withItem(fighter(), "armor", "leather"), { armor: "chain-mail", shield: "shield" });
  expect(checkedOf(character)).toBe("chain-mail/shield");
  const change = pick(character, { armor: "leather", shield: null });
  expect(change.status).toBe("Leather equipped in place of Chain mail.");
  expect(swapToast("Leather", "Chain mail")).toBe(change.status);
  expect(change.character.entity.values).toMatchObject({ wornArmor: "leather", wieldedShield: null });
  expect(change.character.entity.values).not.toHaveProperty("acPick");
  expect(checkedOf(change.character)).toBe("leather/");
  // A pick that only takes the shield off replaces nothing: no toast.
  expect(pick(character, { armor: "chain-mail", shield: null }).status).toBe("");
});

test("given a saved character with an AC pick and nothing worn, a pick writes the worn pair and removes the AC pick", () => {
  const change = pick(withAcPick(fighter(), { armor: "chain-mail", shield: "shield" }), { armor: "plate", shield: "shield" });
  expect(change.character.entity.values).toMatchObject({ wornArmor: "plate", wieldedShield: "shield" });
  expect(change.character.entity.values).not.toHaveProperty("acPick");
  expect(change.status).toBe("Plate equipped in place of Chain mail.");
  expect(checkedOf(change.character)).toBe("plate/shield");
});
