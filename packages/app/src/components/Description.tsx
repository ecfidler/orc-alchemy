// The Description step (ORC-61, ORC-352, docs/design/character-builder.md "The Description step"): Alignment first, a
// ui Select, and then the other 18 fields of the old builder's Description tab, as ui TextInput and TextArea with the
// label above the field, in groups with headings (ORC-504). The group "Sheet style" is between them (ORC-651). Each
// field keeps its text while the user types, and writes it on blur, or on Enter in a one-line field. A write evaluates
// the whole character, so a keystroke does not write. The character name is on the Name step (ORC-342).
import { FieldLabel, Select, TextArea, TextInput } from "@orc-alchemy/ui";
import type { ReactNode } from "react";
import type { BuilderSelection } from "../engine/builder.ts";
import { DESCRIPTION_FIELDS, type DescriptionField, NAME_KEY, normalized, setDescription, storedValue } from "../engine/description.ts";
import { useBuilderCharacter } from "../state/builder-character.tsx";
import { usePick } from "./SelectionControl.tsx";
import { SheetSample, SheetStyleFields } from "./SheetStyleGroup.tsx";
import { StepGroup } from "./StepGroup.tsx";
import { useDraft } from "./use-draft.ts";
import { useMutation } from "./use-mutation.ts";

/** The description field with `key`. The name is on the Name step, so it is in no group. */
const fieldOf = (key: string): DescriptionField => {
  const found = DESCRIPTION_FIELDS.find((field) => field.key === key && key !== NAME_KEY);
  if (!found) throw new Error(`No description field ${key}`);
  return found;
};

/**
 * The five groups of the step and their fields, in order (ORC-504). Alignment is the first field of "Alignment and player", before
 * these. "Sheet style" has three pickers and a sample (SheetStyleGroup). Each group stays open: no control closes it.
 */
const GROUPS: { name: string; fields: DescriptionField[] | "style" }[] = [
  { name: "Alignment and player", fields: ["playerName", "xps"].map(fieldOf) },
  { name: "Appearance", fields: ["age", "sex", "height", "weight", "hair", "eyes", "skin", "imageUrl"].map(fieldOf) },
  { name: "Sheet style", fields: "style" },
  { name: "Personality", fields: ["personalityTrait1", "personalityTrait2", "ideals", "bonds", "flaws"].map(fieldOf) },
  { name: "Backstory", fields: ["description", "factionName", "factionImageUrl"].map(fieldOf) },
];

/** `alignment`: the alignment selection of the character, the first field of the step. */
export function Description({ alignment }: { alignment?: BuilderSelection }) {
  const entity = useBuilderCharacter((state) => state.entity);
  const run = useMutation();
  if (!entity) return null;
  return (
    <div className="@container/description space-y-4">
      {GROUPS.map((group, i) => (
        <StepGroup key={group.name} name={group.name} className="space-y-3">
          {group.fields === "style" ? (
            <>
              <FieldGrid>
                <SheetStyleFields entity={entity} />
              </FieldGrid>
              <SheetSample entity={entity} />
            </>
          ) : (
            <FieldGrid>
              {i === 0 && alignment && <AlignmentField selection={alignment} />}
              {group.fields.map((field) => (
                <TextField
                  key={field.key}
                  field={field}
                  stored={storedValue(entity, field.key)}
                  onCommit={(text) => run((entity) => setDescription(entity, field.key, text))}
                />
              ))}
            </FieldGrid>
          )}
        </StepGroup>
      ))}
    </div>
  );
}

/**
 * The fields of a group. The one-line fields are three in a row on a step 600px wide or more, and one on a narrower
 * step, as on a phone. The width of the step counts, not that of the page. A text area and a URL, with its image, have
 * the full width.
 */
const FieldGrid = ({ children }: { children: ReactNode }) => (
  <div data-fields="" className="grid grid-cols-1 gap-x-[18px] gap-y-3 @min-[600px]/description:grid-cols-3">
    {children}
  </div>
);

/**
 * Alignment, a ui Select with the label "Alignment". It is optional, so it has no left mark and is not a pick left
 * (ORC-488). A pick is a pick of the selection, so a refusal of the engine shows in the status toast.
 */
function AlignmentField({ selection }: { selection: BuilderSelection }) {
  // A Select has no busy look, so its pick happens at once (usePick).
  const { replace, dialog } = usePick(selection, { defer: false });
  const current = selection.selected[0] ?? null;
  return (
    <div className="col-span-full">
      <FieldLabel label={selection.name}>
        <Select
          value={current}
          options={selection.options.map((option): [string, string] => [option.key, option.name])}
          onValueChange={(key) => key !== current && replace(key)}
          placeholder="Choose"
          className="w-64 max-w-full"
        />
      </FieldLabel>
      {dialog}
    </div>
  );
}

function TextField({ field, stored, onCommit }: { field: DescriptionField; stored: string; onCommit: (text: string) => boolean }) {
  // The field shows the text as stored, so "12.9" becomes "12" for XP, and
  // a text that stores the same value does not write.
  const { text, setText, commit } = useDraft(stored, onCommit, (text) => normalized(field.key, text));
  const wide = field.kind === "textarea" || field.kind === "url";
  return (
    <div className={wide ? "col-span-full space-y-2" : undefined}>
      <FieldLabel label={field.label}>
        {field.kind === "textarea" ? (
          <TextArea value={text} onValueChange={setText} onBlur={commit} rows={3} />
        ) : (
          <TextInput value={text} onValueChange={setText} onBlur={commit} onKeyDown={(event) => event.key === "Enter" && commit()} width="full" />
        )}
      </FieldLabel>
      {field.alt && stored.trim() !== "" && <img src={stored} alt={field.alt} className="h-24 w-24 object-cover" />}
    </div>
  );
}
