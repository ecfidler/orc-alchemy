// The golden characters (ORC-237). A class ticket adds its character here.
// This list has no Node.js import, so the app can load it (ORC-238).

import type { GoldenCharacter } from "../define.ts";
import { barbarian } from "./barbarian.ts";
import { bard } from "./bard.ts";
import { cleric } from "./cleric.ts";
import { druid } from "./druid.ts";
import { fighter } from "./fighter.ts";
import { monk } from "./monk.ts";
import { paladin } from "./paladin.ts";
import { paladinSorcerer } from "./paladin-sorcerer.ts";
import { paladinWarlock } from "./paladin-warlock.ts";
import { ranger } from "./ranger.ts";
import { rogue } from "./rogue.ts";
import { sorcerer } from "./sorcerer.ts";
import { tester } from "./tester.ts";
import { warlock } from "./warlock.ts";
import { wizard } from "./wizard.ts";

export const GOLDEN_CHARACTERS: readonly GoldenCharacter[] = [
  tester,
  fighter,
  barbarian,
  monk,
  rogue,
  cleric,
  druid,
  wizard,
  bard,
  paladin,
  ranger,
  sorcerer,
  warlock,
  paladinSorcerer,
  paladinWarlock,
];
