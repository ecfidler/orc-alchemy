// The picks that go when the player drops the draft of a level up, at a close or a change of the class
// (docs/design/level-up.md, "Closing the popup" and "Class"): their list, for the question that comes first.
import { type BuilderSelection, type BuilderStep, treeNodes } from "../engine/builder.ts";
import type { LevelUpChoice, Replacement } from "../engine/level-up.ts";
import { splitLevelPrefix } from "../engine/spells.ts";

/** One line of the list: "Bard College: College of Lore". */
export interface LostPick {
  name: string;
  text: string;
}

const optionName = (selection: BuilderSelection | undefined, key: string) =>
  splitLevelPrefix(selection?.options.find((option) => option.key === key)?.name ?? key).name;

/**
 * The picks of the level: one line for each choice with picks, and one for each replacement that has its two picks. The
 * hit points, the class, and one half of a replacement are not picks. `steps` are the steps of the draft.
 */
export function lostPicks(choices: LevelUpChoice[], replacements: Replacement[], steps: BuilderStep[]): LostPick[] {
  const picks = choices.flatMap(({ selection }) =>
    selection.selected.length === 0 ? [] : [{ name: selection.name, text: selection.selected.map((key) => optionName(selection, key)).join(", ") }],
  );
  const complete = replacements.flatMap(({ path, old, next }) => (old === null || next === null ? [] : [{ path: path.join("/"), old, next }]));
  if (complete.length === 0) return picks;
  const nodes = new Map(steps.flatMap((step) => treeNodes(step.selections, { picked: true })).map((node) => [node.actualPath.join("/"), node]));
  const replaced = complete.map(({ path, old, next }) => ({
    name: "Replaced",
    text: `${optionName(nodes.get(path), old)} with ${optionName(nodes.get(path), next)}`,
  }));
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
