// The Hit points box (ORC-314, docs/design/sheet-interactivity.md "Hit points"): Damage, Heal and Set HP of the Hit
// points popup, and Set temp HP and Remove of the Temporary hit points popup. The engine has the rules; this file has the
// texts of the status toast.
import type { Character2014 } from "./character-2014.ts";
import { concentrationEnded } from "./conditions.ts";
import { type DamageOutcome, type DamageResult, engine2014, type PlayForm } from "./engine-2014.ts";
import { formEndNote } from "./form-end.ts";
import type { PlayAction } from "./play-change.ts";
import type { Sheet } from "./sheet.ts";

/** The hit points now: none stored means full. */
export const hitPointsNow = ({ currentHitPoints, maxHitPoints }: Pick<Sheet, "currentHitPoints" | "maxHitPoints">) => currentHitPoints ?? maxHitPoints;

/** An action of the two popups. The amount is a whole number of 0 or more. */
export type HitPointAction =
  | {
      kind: "damage" | "heal" | "set" | "set-temp";
      amount: number;
      /**
       * The name of the spell of the concentration mark as the sheet shows it, for the status text when the hit points
       * go to 0 and the mark ends (ORC-486). Without it, the text uses the name of the spell record.
       */
      markName?: string;
    }
  | {
      kind: "remove-temp";
    };

/** What damage did, after "12 damage". Damage to 0 hit points says so (ORC-486). */
const OUTCOME_TEXTS: Record<DamageOutcome, string> = {
  none: "",
  hurt: "",
  down: ". 0 hit points: unconscious, make a death save",
  "death-save-failure": " at 0 hit points: one failure",
  "no-longer-stable": ": no longer stable, one failure",
  "instant-death": ": instant death",
};

/** "Wolf at 0 hit points: turned back", with no period. */
const formEndText = ({ creature }: PlayForm) => `${creature.name} at 0 hit points: turned back`;

/** ". Wolf at 0 hit points: turned back, and 9 damage to your normal hit points", or "" when the damage ended no form. */
const formEndPart = ({ formEnded, leftover }: DamageResult) =>
  formEnded ? `. ${formEndText(formEnded)}${leftover > 0 ? `, and ${leftover} damage to your normal hit points` : ""}` : "";

/** "12 damage (5 from the temporary hit points)." Damage of 0 says nothing. */
function damageStatus(amount: number, result: DamageResult): string {
  const { outcome, fromTemp } = result;
  if (outcome === "none") return "";
  const temp = fromTemp > 0 ? ` (${fromTemp} from the temporary hit points)` : "";
  return `${amount} damage${temp}${formEndPart(result)}${OUTCOME_TEXTS[outcome]}.`;
}

/** An action of the two popups. Damage with a concentration mark gives the concentration note, or ends the mark at 0 hit points. */
export const hitPointsChange =
  (action: HitPointAction): PlayAction =>
  (play, character: Character2014) => {
    const engine = engine2014();
    const amount = action.kind !== "remove-temp" && Number.isFinite(action.amount) ? Math.max(0, Math.trunc(action.amount)) : 0;
    const markName = "markName" in action ? action.markName : undefined;
    // In a form the two actions work on the hit points of the form, and the normal ones wait.
    const setsNormal = character.hasLimits && !play.form;
    switch (action.kind) {
      case "damage": {
        const result = engine.damage(play, amount, character);
        const { concentrationSave: note } = result;
        const status = damageStatus(amount, result) + concentrationEnded(play, result.play, character, markName);
        const end = result.formEnded && formEndNote(play, result.formEnded, `${amount} damage undone.`);
        return { play: result.play, status, ...(note && { note }), ...end };
      }
      case "heal":
        return { play: engine.heal(play, amount, character), status: `${amount} healed.`, setsHitPoints: amount > 0 && setsNormal };
      case "set": {
        const next = engine.setHitPoints(play, amount, character);
        const ended = next.form ? undefined : play.form;
        const set = ended ? `0. ${formEndText(ended)}` : engine.playValues(next, character).currentHitPoints;
        return {
          play: next,
          status: `Hit points set to ${set}.${concentrationEnded(play, next, character, markName)}`,
          setsHitPoints: setsNormal,
          ...(ended && formEndNote(play, ended)),
        };
      }
      default:
        return {
          play: engine.setTempHitPoints(play, amount),
          status: amount > 0 ? `Temporary hit points set to ${amount}.` : "Temporary hit points removed.",
        };
    }
  };
