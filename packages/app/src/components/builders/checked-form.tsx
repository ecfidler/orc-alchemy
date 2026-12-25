// The check of a form's record that the homebrew frames share: the My
// Content page (HomebrewBuilder.tsx) and the Customize dialog
// (CustomizeDialog.tsx). The record is checked by its type's validator at
// each change, and the problems of fields that the form does not show are
// listed at the top. A form does not show a problem before the user had a
// try at the field (ORC-489, useShownProblems).

import { untag } from "@orc-alchemy/engine/2014/stored";
import { Button } from "@orc-alchemy/ui";
import { type ReactNode, type RefObject, useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { OPTION_PACK, sameRecord } from "../../engine/content.ts";
import { engine2014 } from "../../engine/engine-2014.ts";
import { type BuilderType, type ItemRecord, type Problem, problemText, withValues } from "./fields.tsx";

export interface CheckedRecord {
  /** The validator's problems, then those of the record as typed (BuilderType.recordProblems), then those of check. */
  problems: Problem[];
  /** The item as the validator returned it, the one to save. */
  item: ItemRecord;
  /** True when there are no problems, so the item can be saved. */
  ok: boolean;
  /** True when the record is not the same as initial (sameRecord), so a close or a navigation asks first. */
  changed: boolean;
}

/**
 * Checks the record with the builder's validator, after its toStore. With optionPack, the
 * validator gets the record with that option source. check gives more
 * problems with the validated item; give a stable function (useCallback),
 * so the check runs only when the record changes.
 */
export function useCheckedRecord(
  builder: BuilderType,
  record: ItemRecord,
  initial: ItemRecord,
  { optionPack, check }: { optionPack?: string; check?: (item: ItemRecord) => Problem[] } = {},
): CheckedRecord {
  const { validator, toStore, recordProblems } = builder;
  const { problems, item } = useMemo(() => {
    // The record to save: the cleanup of the type at Save (BuilderType.toStore), with the option source.
    const stored = toStore ? toStore(record) : record;
    const { problems, item } = engine2014().validate[validator](optionPack === undefined ? stored : { ...stored, [OPTION_PACK]: optionPack });
    return { problems: [...withValues(problems, item), ...(recordProblems?.(record) ?? []), ...(check?.(item as ItemRecord) ?? [])], item: item as ItemRecord };
  }, [validator, toStore, recordProblems, record, optionPack, check]);
  const changed = useMemo(() => !sameRecord(record, initial), [record, initial]);
  return { problems, item, ok: problems.length === 0, changed };
}

/** The problems of the fields that the form does not show (not in fields), as a list named "Problems". Nothing when there are none. */
export function FormProblems({ problems, fields }: { problems: Problem[]; fields: string[] }) {
  const others = problems.filter((p) => !fields.includes(String(p.path[0])));
  if (others.length === 0) return null;
  return (
    <ul aria-label="Problems" className="text-danger">
      {others.map((problem, i) => (
        <li key={i}>{problemText(problem.path.join(" "), problem)}</li>
      ))}
    </ul>
  );
}

/** The control of the field or the section that a list of problems is in, or null. */
function controlOf(list: Element): HTMLElement | null {
  const controls = list.closest(".ui-field, .ui-fieldset")?.querySelectorAll<HTMLElement>('input, textarea, button, [tabindex="0"]') ?? [];
  return [...controls].find((control) => !list.contains(control) && !control.hasAttribute("disabled")) ?? null;
}

/** Shows the place of a list of problems, and puts the focus in its control. */
function goTo(list: Element) {
  const control = controlOf(list);
  // jsdom has no scrollIntoView.
  (control ?? list).scrollIntoView?.({ block: "center" });
  control?.focus({ preventScroll: true });
}

/** The lists of problems that the form shows, in the order of the page. */
const problemLists = (frame: HTMLElement | null) => [...(frame?.querySelectorAll("ul.ui-field-errors") ?? [])];

/** Puts the focus in the first field of the frame that shows a problem, and brings it into view. */
export function goToFirstProblem(frame: HTMLElement | null) {
  const first = problemLists(frame)[0];
  if (first) goTo(first);
}

export interface ShownProblems {
  /** The problems that the form shows now: give them to the Form and to FormProblems. */
  shown: Problem[];
  /** For the onBlur of the frame: the fields that the user changed show their problems from now. */
  onBlur: () => void;
  /** For a Save that has problems: each problem shows from now, and the focus goes to the first one. */
  tryNow: () => void;
  /** The line for the place of Save: the problems as links to their fields. Null before a Save with problems, and with no problem. */
  line: ReactNode;
}

/**
 * When a form shows its problems (ORC-489, docs/design/homebrew-forms.md "Save and the problems"). A new form does not
 * open with red lines. The problem of a field shows after the user changed the field and the focus left it. A Save
 * with problems does not save: it shows each problem, puts the focus in the first field that has one, and lists the
 * problems in a line at Save, each a link to its field. `frame` is the element that holds the form. The line reads
 * the problem lists of the page, because each form writes the text of its own problems.
 */
export function useShownProblems(problems: Problem[], record: ItemRecord, initial: ItemRecord, frame: RefObject<HTMLElement | null>): ShownProblems {
  const [tries, setTries] = useState(0);
  const [left, setLeft] = useState<ReadonlySet<string>>(() => new Set());
  const onBlur = useCallback(() => {
    const changed = [...new Set([...Object.keys(record), ...Object.keys(initial)])].filter((key) => !sameRecord(record[key], initial[key])).map(untag);
    setLeft((was) => (changed.every((field) => was.has(field)) ? was : new Set([...was, ...changed])));
  }, [record, initial]);
  const shown = useMemo(() => (tries > 0 ? problems : problems.filter((p) => left.has(String(p.path[0])))), [tries, left, problems]);

  // After a try, the focus goes to the first field with a problem. The lists are in the page after the render.
  useEffect(() => {
    if (tries > 0) goToFirstProblem(frame.current);
  }, [tries, frame]);

  const [items, setItems] = useState<string[]>([]);
  useLayoutEffect(() => {
    const texts =
      tries === 0 || shown.length === 0
        ? []
        : problemLists(frame.current).flatMap((list) => [...list.querySelectorAll("li")].map((li) => li.textContent ?? ""));
    setItems((was) => (was.length === texts.length && was.every((text, i) => text === texts[i]) ? was : texts));
  }, [tries, shown, frame]);
  const open = (n: number) => {
    const lists = problemLists(frame.current).flatMap((list) => [...list.querySelectorAll("li")].map(() => list));
    if (lists[n]) goTo(lists[n]);
  };
  const line = items.length > 0 && (
    <div role="group" aria-label="Problems of the form" className="min-w-0 text-[14.5px]">
      <span className="font-semibold text-danger">{items.length === 1 ? "1 problem:" : `${items.length} problems:`}</span>{" "}
      {items.map((text, i) => (
        <span key={i}>
          <Button variant="link" className="text-[14.5px]" onClick={() => open(i)}>
            {text}
          </Button>{" "}
        </span>
      ))}
    </div>
  );
  return { shown, onBlur, tryNow: () => setTries((n) => n + 1), line };
}
