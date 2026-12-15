// The Resources section of the class form and the subclass form (homebrew-forms.md, "Resources" and "The resource
// card"; ORC-477). The section is before Selections and Features. It has a card for each resource of the item, and
// "+ Add a resource". The key of a new resource follows its name until the form is saved; the key of a stored
// resource does not change. The X of a resource asks first, and the delete removes each cost that names the
// resource. In a subclass form, each resource of the class shows above the cards as a card that the user cannot
// change, with its preview: for a subclass of an SRD class the SRD resource, such as Ki of the monk, and for a pack
// class the resources of its class item. Each card says how many options the resource has, and its preview shows
// them (ORC-478). An SRD resource of the class has the text of the SRD feature that it replaces, from the SRD class
// file of the Compendium, which loads as a chunk of its own. Under the help text, a yellow line suggests a resource
// for each feature whose text gives one; its "Use this" makes the resource and sets the cost of its options, and a
// toast says what it did (ORC-480; homebrew-forms.md, "In the form").
import { Fieldset, Toast, useConfirm } from "@orc-alchemy/ui";
import { useMemo, useState } from "react";
import { loadSrdClass, type SrdClass, srdFeatureText } from "../../compendium/srd-text.ts";
import { useLoaded } from "../../compendium/use-loaded.ts";
import { tag, untag } from "../../engine/content.ts";
import { RESOURCES_KEY } from "../../resources/pack-keys.ts";
import { type PackResourceRecord, readPackResources } from "../../resources/pack-resources.ts";
import { SRD_RESOURCES } from "../../resources/srd-resources.ts";
import { useHomebrew } from "../../state/homebrew.ts";
import { costResources, optionCount, optionCountText, resourceExamples, type SelectionInfo, withResourceKey } from "./cost-form.ts";
import { AddButton, Card, Help, type ItemRecord } from "./fields.tsx";
import { ResourceCard } from "./ResourceCard.tsx";
import { newResource, packResourceKeys, resourceKey, resourceSummary, storedResources, withoutResource } from "./resource-form.ts";
import { type ExamplesAt, ResourcePreview } from "./resource-preview.tsx";
import {
  featureLabel,
  featureName,
  formItemContext,
  type ResourceLine,
  resourceLines,
  resourceLineText,
  resourceToast,
  withSuggestedResource,
} from "./resource-suggestion-form.ts";
import { SuggestionLine } from "./SuggestionLines.tsx";
import { suggestItemResources } from "./suggested-resources.ts";

/** The question of the confirm dialog that deletes a resource: "Delete “Focus”?". */
export const deleteResourceQuestion = (resource: Record<string, unknown>) => {
  const name = String(resource[tag("name")] ?? "").trim();
  return `Delete ${name === "" ? "this resource" : `“${name}”`}?`;
};

/**
 * The SRD class with the key, loaded as the Compendium loads it (loadSrdClass), or undefined while it loads, after a
 * load that fails, and for a key that is not an SRD class.
 */
export const useSrdClass = (key: string): SrdClass | undefined => useLoaded(`classes/${key}`, () => loadSrdClass(key)).value;

/**
 * The resources of a class that a subclass form shows: the SRD resources of an SRD class, with the name of the
 * engine feature that each replaces and the text of that feature in `srdClass` (useSrdClass), and the resources of the
 * class item of a loaded pack. `homebrew` is the loaded packs, as the sheet reads them.
 */
export function classResources(classKey: string, homebrew: unknown, srdClass?: SrdClass): PackResourceRecord[] {
  const srd: PackResourceRecord[] = SRD_RESOURCES.resources
    .filter((r) => r.class === classKey)
    .map(({ key, class: c, level, unit, amount, rest, die, facts, replaces }) => ({
      key,
      class: c,
      level,
      ...(unit ? { unit } : {}),
      amount,
      rest,
      ...(die ? { die } : {}),
      ...(facts ? { facts } : {}),
      name: replaces.name,
      text: srdFeatureText(srdClass, replaces.name),
    }));
  const pack = readPackResources(homebrew).resources.filter((r) => r.class === classKey && r.subclass === undefined && !srd.some((s) => s.key === r.key));
  return [...srd, ...pack];
}

/**
 * A resource of the class in a subclass form: its name, one line with its values, the number of options of the
 * subclass, and its preview with them.
 */
function ClassResourceCard({ record, className, options, examples }: { record: PackResourceRecord; className: string; options: number; examples: ExamplesAt }) {
  return (
    <Card
      top={
        <>
          <span className="text-[19px] font-semibold">{record.name}</span>
          <span className="font-sans text-xs font-semibold uppercase tracking-wide text-ink-muted">A resource of the {className.toLowerCase()} class</span>
        </>
      }
    >
      <p className="text-[14.5px] text-ink-muted">{resourceSummary(record, className)}. The class sets these values, and this form cannot change them.</p>
      <p className="text-[14.5px] text-ink-muted">
        {optionCountText(options)} in this subclass. To add an option, set a cost on a feature or on the picks of a selection.
      </p>
      <ResourcePreview name={`${record.name} (${className})`} record={record} examples={examples} shortText />
    </Card>
  );
}

/**
 * The Resources section. classKey is the key of the class of the resources; subclass is the key of the subclass in a
 * subclass form. levelName is the name of the class. ofClass are the resources of the class, which a subclass form
 * shows as cards that the user cannot change. selections are the selections of the loaded packs, for the options of
 * each resource (ORC-478).
 */
export function ResourcesSection({
  record,
  onChange,
  classKey,
  subclass,
  levelName,
  ofClass = [],
  selections,
}: {
  record: ItemRecord;
  onChange: (record: ItemRecord) => void;
  classKey: string;
  subclass?: string;
  levelName: string;
  ofClass?: PackResourceRecord[];
  selections: Readonly<Record<string, SelectionInfo>>;
}) {
  const [confirm, confirmDialog] = useConfirm();
  const resources = storedResources(record);
  const keyOf = (resource: Record<string, unknown>) => untag(resource[tag("key")]);
  // The keys that the item stored when the form opened. They do not change with the name.
  const [stored] = useState(() => new Set(resources.map(keyOf)));
  // The keys of the other resources of the class: of the class, of the class item and each other subclass in the loaded packs, and the other cards.
  const homebrew = useHomebrew((state) => state.homebrew);
  const inPacks = useMemo(() => packResourceKeys(homebrew, classKey, subclass), [homebrew, classKey, subclass]);
  const taken = (except: number) => [...ofClass.map((r) => r.key), ...inPacks, ...resources.filter((_, i) => i !== except).map(keyOf)];
  const setAll = (next: Record<string, unknown>[]) => onChange({ ...record, [RESOURCES_KEY]: next });
  const setAt = (i: number, resource: Record<string, unknown>) => setAll(resources.map((r, j) => (j === i ? resource : r)));
  // A new key moves each cost that names the resource with it (ORC-478).
  const rename = (i: number, name: string) => {
    const resource = resources[i];
    const key = stored.has(keyOf(resource)) ? keyOf(resource) : resourceKey(name, taken(i));
    const next = { ...resource, [tag("name")]: name, [tag("key")]: tag(key) };
    onChange(withResourceKey({ ...record, [RESOURCES_KEY]: resources.map((r, j) => (j === i ? next : r)) }, keyOf(resource), key));
  };
  const source = { classKey, ...(subclass === undefined ? {} : { subclass }) };
  const examples =
    (key: string): ExamplesAt =>
    (numbers) =>
      resourceExamples(record, key, source, selections, numbers);
  const remove = async (i: number) => {
    if (await confirm(deleteResourceQuestion(resources[i]), "Delete resource", undefined, { actionIcon: "trash" })) onChange(withoutResource(record, i));
  };
  // The suggested resources of the features (ORC-480). A new key does not take a key of the class.
  const known = costResources(record, classKey, subclass, ofClass, levelName);
  const lines = resourceLines(suggestItemResources(record, formItemContext(classKey, known, inPacks, selections)));
  const [toast, setToast] = useState({ text: "", key: 0 });
  const use = (line: ResourceLine) => {
    onChange(withSuggestedResource(record, line));
    setToast((last) => ({ text: resourceToast(line), key: last.key + 1 }));
  };
  return (
    <Fieldset legend="Resources" look="section">
      {confirmDialog}
      <Help>
        {subclass === undefined
          ? "A resource is a count that options spend from, such as the ki points of a monk."
          : "A feature of this subclass can spend a resource of its class. A resource that you add here is for this subclass only."}
      </Help>
      {lines.map((line) => (
        <SuggestionLine
          key={line.resource.feature}
          lead={`The text of ${featureLabel(line.resource.name, line.resource.feature)} says`}
          quote={line.resource.match.quote}
          text={resourceLineText(line, source, levelName)}
          onUse={() => use(line)}
          buttonName={`${featureName(line.resource.name, line.resource.feature)} resource: Use this`}
        />
      ))}
      <Toast status={toast.text} statusKey={toast.key} />
      {ofClass.map((r) => (
        <ClassResourceCard key={r.key} record={r} className={levelName} options={optionCount(record, r.key, selections)} examples={examples(r.key)} />
      ))}
      {resources.map((resource, i) => (
        <ResourceCard
          key={i}
          resource={resource}
          n={i + 1}
          levelName={levelName}
          classKey={classKey}
          subclass={subclass}
          onChange={(next) => setAt(i, next)}
          onName={(name) => rename(i, name)}
          onDelete={() => void remove(i)}
          options={optionCount(record, keyOf(resource), selections)}
          examples={examples(keyOf(resource))}
        />
      ))}
      <AddButton onClick={() => setAll([...resources, newResource(resourceKey("", taken(-1)), 1)])}>Add a resource</AddButton>
    </Fieldset>
  );
}
