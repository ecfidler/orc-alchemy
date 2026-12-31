import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { damageType, damageWords } from "./DamageWords.tsx";

afterEach(cleanup);

/** Each word in color, with its color. */
const inColor = (node: React.ReactNode) =>
  [...render(<p>{node}</p>).container.querySelectorAll<HTMLElement>("span")].map((span) => [span.textContent, span.style.getPropertyValue("--damage")]);

test.each([
  ["Fire", [["Fire", "var(--damage-fire)"]]],
  ["Slashing", []],
  ["Fire (from a potion)", []],
  ["", []],
])("the name %j of a damage type", (name, words) => {
  expect(inColor(damageType(name))).toEqual(words);
});

test.each([
  ["You have resistance to cold damage.", [["cold", "var(--damage-cold)"]]],
  [
    "It deals 2d6 Fire damage and 1d6 poison\ndamage.",
    [
      ["Fire", "var(--damage-fire)"],
      ["poison", "var(--damage-poison)"],
    ],
  ],
  [
    "It deals an extra 1d8 Cold, Fire, or Thunder damage.",
    [
      ["Cold", "var(--damage-cold)"],
      ["Fire", "var(--damage-fire)"],
      ["Thunder", "var(--damage-thunder)"],
    ],
  ],
  [
    "It deals an extra 1d8 Necrotic or Radiant damage.",
    [
      ["Necrotic", "var(--damage-necrotic)"],
      ["Radiant", "var(--damage-radiant)"],
    ],
  ],
  ["You resist acid and slashing damage.", [["acid", "var(--damage-acid)"]]],
  ["You resist the cold, and you deal slashing damage.", []],
  ["You can cast Fire Bolt, and you have Cold Weather Gear.", []],
  ["It deals slashing damage, and the target is poisoned.", []],
  ["Damage from the campfire damages you.", []],
])("the damage types in the text %j", (text, words) => {
  expect(inColor(damageWords(text))).toEqual(words);
  expect(document.body.textContent).toBe(text);
});
