// PROTOTYPE (ORC-590), throwaway: the choices of a class with the text of each option beside the list, from the SRD text
// files of the Compendium. A pack option would show the text of its record: this page has SRD content only.
import { Button, Dialog, ListPanel, type ListPanelItem, type ListPanelPlace } from "@orc-alchemy/ui";
import { type ReactNode, useId, useState } from "react";
import { EntryText } from "../../src/compendium/EntryText.tsx";
import { type Block, loadSrdClass, loadSrdText, type SrdClass, type SrdInvocation, type SrdSubclass } from "../../src/compendium/srd-text.ts";
import { useLoaded } from "../../src/compendium/use-loaded.ts";
import { SubclassDetail } from "../../src/components/ClassDetail.tsx";
import { ChooseAction } from "../../src/components/MainPick.tsx";
import { SelectionControl, usePick, useUnavailable } from "../../src/components/SelectionControl.tsx";
import { Heading } from "../../src/components/selection-heading.tsx";
import type { BuilderOption, BuilderSelection } from "../../src/engine/builder.ts";
import { subclassDescription } from "../../src/engine/class-detail.ts";
import { hasSearch, shownOptions } from "../../src/engine/selection-control.ts";

type TextOf = (option: { key: string; name: string; place: ListPanelPlace }) => ReactNode;

const plainName = (name: string) => name.replace(/\.$/, "").replaceAll("’", "'").toLowerCase();

/** The blocks of an option that a class feature lists, such as Archery in Fighting Style: after its heading, or with its lead. */
function optionBlocks(srd: SrdClass, name: string): Block[] | undefined {
  const starts = (block: Block) => (typeof block === "object" && ("heading" in block || "lead" in block) ? block : undefined);
  for (const { text } of [...srd.features, ...srd.subclasses.flatMap((s) => s.features)]) {
    const at = text.findIndex((block) => {
      const start = starts(block);
      return start !== undefined && plainName("heading" in start ? start.heading : start.lead) === plainName(name);
    });
    if (at < 0) continue;
    const end = text.findIndex((block, i) => i > at && starts(block) !== undefined);
    const own = text[at];
    const rest = text.slice(at + 1, end < 0 ? undefined : end);
    return typeof own === "object" && "lead" in own ? [own.text, ...rest] : rest;
  }
  return undefined;
}

const Name = ({ children }: { children: ReactNode }) => <h4 className="text-[24px] leading-tight font-semibold">{children}</h4>;

/**
 * The features by level, with the look of the table of the builder. The names are those of the SRD, as in the texts
 * below it: the engine has other names for some, such as "Skill Proficiency" for Bonus Proficiencies.
 */
function LevelTable({ subclass }: { subclass: SrdSubclass }) {
  const levels = [...new Set(subclass.features.map((f) => f.level))];
  return (
    <table className="w-full border-collapse text-left">
      <thead>
        <tr className="font-sans text-[12.5px]">
          <th scope="col" className="w-14 pb-1 font-bold">
            Level
          </th>
          <th scope="col" className="pb-1 font-bold">
            Features
          </th>
        </tr>
      </thead>
      <tbody>
        {levels.map((level) => (
          <tr key={level} className="border-t border-rule align-top">
            <td className="pt-1 font-sans text-[12px] text-ink-muted">{level}</td>
            <td className="py-0.5 text-[15px]">
              {subclass.features
                .filter((f) => f.level === level)
                .map((f) => f.name)
                .join(", ")}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** The text of a subclass: one sentence, the level table, each feature with its level and its full text, and then the story of the SRD. */
function SubclassText({ subclass }: { subclass: SrdSubclass }) {
  return (
    <div className="space-y-4 text-[16px]">
      <p>{subclassDescription(subclass.key, undefined)}</p>
      <LevelTable subclass={subclass} />
      {subclass.features.map((feature) => (
        <section key={`${feature.level} ${feature.name}`} className="space-y-1 border-t border-rule pt-3">
          <h5 className="flex items-baseline gap-3 text-[18px] leading-tight font-semibold">
            <span className="min-w-0">{feature.name}</span>
            <span className="ml-auto flex-none font-sans text-[12.5px] font-normal text-ink-muted">Level {feature.level}</span>
          </h5>
          <EntryText blocks={feature.text} />
        </section>
      ))}
      <div className="border-t border-rule pt-3">
        <EntryText blocks={subclass.description} />
      </div>
    </div>
  );
}

/** A list of options with the text of the current one, and its Choose button. */
function OptionPanel({
  label,
  noun,
  options,
  textOf,
  picked,
  locked,
  action,
}: {
  label: string;
  noun: string;
  options: readonly BuilderOption[];
  textOf: TextOf;
  picked: string[];
  locked: (key: string) => string | undefined;
  action: (item: ListPanelItem<string>, place: ListPanelPlace) => ReactNode;
}) {
  return (
    <ListPanel
      label={label}
      items={options.map((o) => {
        const reason = picked.includes(o.key) ? undefined : locked(o.key);
        return { value: o.key, label: o.name, ...(reason !== undefined && { unavailable: reason }) };
      })}
      defaultCurrent={picked[0] ?? null}
      showFirst
      picked={picked}
      search={hasSearch(options.length) ? { placeholder: `Search ${options.length} ${noun}s` } : undefined}
      detail={(item, place) => (
        <div className="space-y-2.5">
          {place === "panel" && <Name>{item.label}</Name>}
          {textOf({ key: item.value, name: item.label, place })}
        </div>
      )}
      action={action}
      emptyText={`Select a ${noun} to read about it.`}
    />
  );
}

/** The options of a selection with their texts. A click on Choose picks; a selection of more than one pick has Remove. */
function PickPanel({ selection, noun, textOf }: { selection: BuilderSelection; noun: string; textOf: TextOf }) {
  const id = useId();
  const unavailable = useUnavailable(selection);
  const { select, deselect, replace, dialog, pending } = usePick(selection);
  const many = selection.max === null || selection.max > 1;
  const full = many && selection.remaining <= 0;
  return (
    <>
      <OptionPanel
        label={selection.name}
        noun={noun}
        options={shownOptions(selection)}
        textOf={textOf}
        picked={selection.selected}
        locked={(key) => unavailable.get(key) ?? (full ? "Remove a choice first." : undefined)}
        action={(item, place) =>
          many && selection.selected.includes(item.value) ? (
            <Button icon="x" onClick={() => deselect(item.value)}>
              Remove {item.label}
            </Button>
          ) : (
            <ChooseAction
              item={item}
              reasonId={`${id}-${place}`}
              pickedText={selection.selected.includes(item.value) ? "Chosen" : null}
              onChoose={many ? select : replace}
              busy={pending.has(item.value)}
            />
          )
        }
      />
      {dialog}
    </>
  );
}

/** A choice of the Class choices page: the list with the texts, or the control of the builder when no option has a text. */
export function ClassChoice({ selection, classKey }: { selection: BuilderSelection; classKey: string }) {
  const { value: srd, failed } = useLoaded(`classes/${classKey}`, () => loadSrdClass(classKey).then((file) => file ?? null));
  if (srd === undefined && !failed) return null;
  if (!srd) return <SelectionControl selection={selection} />;
  if (selection.tags.includes("subclass")) {
    const textOf: TextOf = ({ key, name, place }) => {
      const subclass = srd.subclasses.find((s) => s.key === key);
      return <>{subclass ? <SubclassText subclass={subclass} /> : <SubclassDetail classKey={classKey} optionKey={key} name={name} place={place} />}</>;
    };
    return <PickPanel selection={selection} noun="subclass" textOf={textOf} />;
  }
  if (!shownOptions(selection).some((o) => optionBlocks(srd, o.name))) return <SelectionControl selection={selection} />;
  const textOf: TextOf = ({ name }) => {
    const blocks = optionBlocks(srd, name);
    return blocks && <div className="text-[16px]">{<EntryText blocks={blocks} />}</div>;
  };
  return <PickPanel selection={selection} noun="choice" textOf={textOf} />;
}

function useInvocationText(): TextOf {
  const { value } = useLoaded("invocations", () => loadSrdText("invocations"));
  return ({ key }) => {
    const found: SrdInvocation | undefined = value?.find((i) => i.key === key);
    if (!found) return null;
    return (
      <div className="space-y-2 text-[16px]">
        {found.prerequisite && (
          <div className="flex gap-2 font-sans text-[13.5px] text-ink-muted">
            <span>Prerequisite:</span>
            <EntryText blocks={[found.prerequisite]} />
          </div>
        )}
        <EntryText blocks={found.description} />
      </div>
    );
  };
}

function InvocationDialog({
  title,
  open,
  onOpenChange,
  children,
}: {
  title: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} size="wide" title={title} footer={false}>
      {open && (
        <>
          <div className="level-up-wide-list">{children}</div>
          <div className="flex justify-end pt-3">
            <Button variant="solid" icon="check" onClick={() => onOpenChange(false)}>
              Done
            </Button>
          </div>
        </>
      )}
    </Dialog>
  );
}

/** The new invocations of a level: the names of the picks, and a button that opens the list with the texts, as for the spells. */
export function InvocationPick({ selection }: { selection: BuilderSelection }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const textOf = useInvocationText();
  const text = selection.max === 1 ? "Add new invocation" : "Add new invocations";
  const names = selection.options.filter((o) => o.selected).map((o) => o.name);
  return (
    <section aria-labelledby={id} className="space-y-2">
      <Heading id={id} selection={selection} />
      <p className={`min-h-6 ${names.length > 0 ? "" : "text-ink-muted"}`}>{names.length > 0 ? names.join(", ") : "None"}</p>
      <Button icon="sparkles" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {text}
      </Button>
      <InvocationDialog title={text} open={open} onOpenChange={setOpen}>
        <PickPanel selection={selection} noun="invocation" textOf={textOf} />
      </InvocationDialog>
    </section>
  );
}

/** One invocation of a list, for one side of a replacement. */
export function OneInvocation({
  title,
  open,
  onOpenChange,
  node,
  options,
  chosen,
  locked,
  onChoose,
}: {
  title: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  node: BuilderSelection;
  options: BuilderOption[];
  chosen: string | null;
  locked: (key: string) => string | undefined;
  onChoose: (key: string) => void;
}) {
  const id = useId();
  const textOf = useInvocationText();
  const unavailable = useUnavailable(node);
  const known = options.length < node.options.length;
  return (
    <InvocationDialog title={title} open={open} onOpenChange={onOpenChange}>
      <OptionPanel
        label={title}
        noun="invocation"
        options={options.filter((o) => o.key !== "custom")}
        textOf={textOf}
        picked={chosen === null ? [] : [chosen]}
        locked={(key) => locked(key) ?? (known ? undefined : unavailable.get(key))}
        action={(item, place) => (
          <ChooseAction item={item} reasonId={`${id}-${place}`} pickedText={item.value === chosen ? "Chosen" : null} onChoose={onChoose} />
        )}
      />
    </InvocationDialog>
  );
}
