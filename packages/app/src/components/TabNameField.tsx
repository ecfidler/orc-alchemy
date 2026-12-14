// The field of a tab name (ORC-475, docs/design/features-and-traits.md "A tab name"): 1 to 30 characters, not the name
// of a different tab, capitals ignored. The check runs when the user gives the name, with Enter or the button of the
// dialog, and the message shows below the field, in a space that the field keeps for it.
import { Field, FieldLabel, TextInput } from "@orc-alchemy/ui";
import { useState } from "react";
import { TAB_NAME_MAX, tabNameProblem } from "../features/user-tabs.ts";

/**
 * A field for a tab name: a label above it, a field that stops at 30 characters, and the message below it. Enter gives
 * the name. With `onEscape`, Escape calls it and does not close the dialog.
 */
export function TabNameField({
  label,
  value,
  onChange,
  problem,
  onEnter,
  onEscape,
  autoFocus,
}: {
  label: string;
  value: string;
  onChange: (text: string) => void;
  problem: string;
  onEnter: () => void;
  /** Escape in the field calls it, and the dialog around the field stays open. */
  onEscape?: () => void;
  autoFocus?: boolean;
}) {
  return (
    <Field label={label} errors={problem ? [problem] : []} reserveError>
      <FieldLabel label={label}>
        <TextInput
          value={value}
          onValueChange={onChange}
          maxLength={TAB_NAME_MAX}
          width="full"
          autoFocus={autoFocus}
          onKeyDown={(event) => {
            if (event.key === "Escape" && onEscape) {
              event.preventDefault();
              event.stopPropagation();
              onEscape();
            }
            if (event.key !== "Enter") return;
            event.preventDefault();
            onEnter();
          }}
        />
      </FieldLabel>
    </Field>
  );
}

/**
 * The state of a tab name field: its text and its message. `give` checks the name against `taken` and gives it to
 * `onName` when it can be. A change of the text takes the message away.
 */
export function useTabName(taken: readonly string[], onName: (name: string) => void, start = "") {
  const [value, setValue] = useState(start);
  const [problem, setProblem] = useState("");
  const change = (text: string) => {
    setValue(text);
    setProblem("");
  };
  const give = () => {
    const found = tabNameProblem(value, taken);
    setProblem(found);
    if (found === "") onName(value.trim());
  };
  return { value, change, problem, give, clear: () => change("") };
}
