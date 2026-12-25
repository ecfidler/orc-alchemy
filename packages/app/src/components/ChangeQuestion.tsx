// The question before a change that removes picks (ORC-344, docs/design/character-builder.md "A change that removes
// picks"): the ui AlertDialog, with the change in its title, the line "This removes these picks:" and the list of the picks, and
// the buttons Cancel and the action. A change that removes no pick asks nothing. After the action, the picks go and
// then the engine gets the change; a refusal shows in the status toast. When the character
// changed while the question was open, the change is planned again for it, and it is made only when it removes no
// pick that the question did not list. A change of a starting equipment pick asks when it loses changes of the user from
// the Inventory (ORC-565, "The starting equipment"): the line "These changes will be lost:" and a row for each item.
import { useConfirm } from "@orc-alchemy/ui";
import type { ReactNode, RefObject } from "react";
import { type ChangePlan, type PickChange, planChange, planStartingPick, type RemovedRow, type StartingPickChange } from "../engine/removed-picks.ts";
import type { LostItem } from "../items/starting-picks.ts";
import { useBuilderCharacterStore, useBuilderContent } from "../state/builder-character.tsx";
import { useBuilderStatus } from "./builder-context.tsx";

/** The list in the body of a question, under its line: a term at the left of each row, and its details at the right, each on a line. */
function QuestionList({ line, rows }: { line: string; rows: { key: string; term: string; details: string[] }[] }) {
  return (
    <>
      <p className="mb-2">{line}</p>
      <dl className="space-y-1 font-sans text-[13.5px] leading-5">
        {rows.map(({ key, term, details }) => (
          <div key={key} className="grid grid-cols-[7rem_minmax(0,1fr)] gap-x-3">
            <dt className="text-ink-muted">{term}</dt>
            {details.map((detail) => (
              <dd key={detail} className="col-start-2">
                {detail}
              </dd>
            ))}
          </div>
        ))}
      </dl>
    </>
  );
}

/**
 * The picks that go, as the body of the question: "This removes these picks:", then the rows by place, the step or the level at
 * the left, and the selection and its picks at the right: "Proficiencies", "Skill Proficiency: Insight, Religion".
 */
export function RemovedPicks({ rows }: { rows: RemovedRow[] }) {
  const places = [...new Set(rows.map((row) => row.place))];
  const detailsOf = (place: string) => rows.filter((row) => row.place === place).map((row) => `${row.selection}: ${row.picks.join(", ")}`);
  return <QuestionList line="This removes these picks:" rows={places.map((place) => ({ key: place, term: place, details: detailsOf(place) }))} />;
}

/** The changes from the Inventory that go, as the body of the question: the name of each item at the left, its changes at the right. */
function LostChanges({ items }: { items: LostItem[] }) {
  return (
    <QuestionList line="These changes will be lost:" rows={items.map(({ identity, name, changes }) => ({ key: identity, term: name, details: [changes] }))} />
  );
}

/** A change that the question can ask about. */
type Change = PickChange | StartingPickChange;

/**
 * The function that makes a change, and the element of its question; render the element in the component. The
 * function asks first when the change removes picks, and makes it only after the action. Cancel changes nothing. At
 * the close the focus goes to `finalFocus`, or else back to the control that had it when the question opened. The
 * function gives true when the change was made, and false after Cancel or a refusal of the engine.
 */
export function useChangeQuestion(): [change: (change: Change, finalFocus?: RefObject<HTMLElement | null>) => Promise<boolean>, dialog: ReactNode] {
  const [confirm, dialog] = useConfirm();
  const character = useBuilderCharacterStore();
  const content = useBuilderContent();
  const say = useBuilderStatus();

  /** The plan of the change for the character as it is now, or null when there is no character or the plan throws. */
  function plan(change: Change): ChangePlan | null {
    const { entity, play } = character.getState();
    if (entity === null) return null;
    try {
      const input = { entity, play: play ?? undefined, content };
      return change.kind === "starting-pick" ? planStartingPick(input, change) : planChange(input, change);
    } catch (e) {
      say(e instanceof Error ? e.message : String(e), "error");
      return null;
    }
  }

  async function change(change: Change, finalFocus?: RefObject<HTMLElement | null>): Promise<boolean> {
    const first = plan(change);
    if (first === null) return false;
    const { question } = first;
    if (question !== null) {
      const options =
        "items" in question ? { body: <LostChanges items={question.items} />, strong: "cancel" as const } : { body: <RemovedPicks rows={question.rows} /> };
      if (!(await confirm(question.title, question.action, undefined, { ...options, finalFocus }))) return false;
    }
    // The character can change while the question is open: then the plan is made again for it.
    let chosen = first;
    if (character.getState().entity !== first.entity) {
      const next = plan(change);
      const goes = ({ removed, lost }: ChangePlan) => [...removed.map((path) => path.join("/")), ...lost];
      const listed = new Set(goes(first));
      // The player did not agree to a pick, an item or a change of an item that the question did not list.
      if (next === null || goes(next).some((text) => !listed.has(text))) return false;
      chosen = next;
    }
    // The Undo of an item change, in the toast of the builder, is for the character before this change: it would write the
    // old facts of an item back. The toast goes first, because a refusal of the engine shows in it.
    say("");
    try {
      character.getState().updateWithPlay(() => chosen.apply());
      return true;
    } catch (e) {
      say(e instanceof Error ? e.message : String(e), "error");
      return false;
    }
  }
  return [change, dialog];
}
