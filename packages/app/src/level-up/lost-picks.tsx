// The picks that go when the player drops the draft of a level up, at a close or a change of the class
// (docs/design/level-up.md, "Closing the popup" and "Class"): their list, for the question that comes first.
import type { BuilderStep } from "../engine/builder.ts";
import type { LevelUpChoice, Replacement } from "../engine/level-up.ts";
import { optionName, replacedPicks } from "../engine/level-up-replacement.ts";

/** One line of the list: "Bard College: College of Lore". */
export interface LostPick {
  name: string;
  text: string;
}

/**
 * The picks of the level: one line for each choice with picks, and one for each replacement that has its two picks. The
 * hit points, the class, and one half of a replacement are not picks. `steps` are the steps of the draft.
 */
export function lostPicks(choices: LevelUpChoice[], replacements: Replacement[], steps: BuilderStep[]): LostPick[] {
  const picks = choices.flatMap(({ selection }) =>
    selection.selected.length === 0 ? [] : [{ name: selection.name, text: selection.selected.map((key) => optionName(selection, key)).join(", ") }],
  );
  const replaced = replacedPicks(steps, replacements).map(({ old, now }) => ({ name: "Replaced", text: `${old.name} with ${now.name}` }));
  return [...picks, ...replaced];
}

/** The list of the picks, in the body of the question before they go. */
export function LostPicks({ picks }: { picks: LostPick[] }) {
  return (
    <ul className="list-disc space-y-0.5 pl-5 text-[15px]">
      {picks.map(({ name, text }, i) => (
        // Two choices can have the same name and the same pick, and the list does not change while it shows.
        <li key={i}>
          <b className="font-semibold">{name}:</b> {text}
        </li>
      ))}
    </ul>
  );
}
