// PROTOTYPE (ORC-590), throwaway: one spell from a list with the panes of the Spells panel, and the optional part that
// replaces one known spell or invocation (ORC-588).
import { Button, Checkbox, Dialog } from "@orc-alchemy/ui";
import { useId, useRef, useState } from "react";
import { SelectionControl, usePick } from "../../src/components/SelectionControl.tsx";
import { INITIAL_FOCUS, type RowMark } from "../../src/components/SpellList.tsx";
import { SpellPanes } from "../../src/components/SpellPanes.tsx";
import { SpellStepSelection } from "../../src/components/Spells.tsx";
import { SpellView } from "../../src/components/SpellView.tsx";
import { HEADING_CLASSES, Heading } from "../../src/components/selection-heading.tsx";
import { isSpellSelection, type OptionSpell, optionSpellGroups } from "../../src/engine/spell-list.ts";
import type { SpellLookup } from "../../src/engine/spell-records.ts";
import { useSpellLookup } from "../../src/state/spell-records.ts";
import { type NewPick, pathKey, type Replaceable, type Replacement } from "./level.ts";
import { InvocationPick, OneInvocation } from "./OptionTexts.tsx";
import { useLevelUp } from "./run.tsx";

type MarkOf = (spell: OptionSpell) => RowMark;

function PickLine({ mark }: { mark: RowMark }) {
  const id = useId();
  if (mark.kind === "none") return null;
  if (mark.kind === "locked") return <p className="font-sans text-[13.5px] text-ink-muted">Not available. {mark.reason}</p>;
  return (
    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-sans text-[13.5px]">
      <Checkbox
        label={mark.box.checked ? "Chosen" : "Not chosen"}
        name="Chosen"
        checked={mark.box.checked}
        disabled={mark.box.disabled}
        aria-describedby={mark.box.description ? id : undefined}
        onCheckedChange={mark.box.onChange}
        className="gap-2.5"
      />
      {mark.box.description && (
        <span id={id} className="text-ink-muted">
          {mark.box.description}
        </span>
      )}
    </div>
  );
}

/** The list of spells and the text of the current one, as in the builder popup. */
export function SpellPicker({ selection, lookup, marks }: { selection: Replaceable["node"]; lookup: SpellLookup; marks: MarkOf }) {
  const panes = useRef<HTMLDivElement>(null);
  return (
    <SpellPanes
      groups={optionSpellGroups(selection, lookup)}
      lookup={lookup}
      panes={panes}
      fallback={() => null}
      marks={marks}
      view={(spell, { record, mark }) => (
        <SpellView name={spell.name} spell={record}>
          {mark && <PickLine mark={mark} />}
        </SpellView>
      )}
    />
  );
}

/** A dialog to choose one spell of a list. The box chooses it, or another one in its place. */
function OneSpell({
  title,
  open,
  onOpenChange,
  selection,
  chosen,
  locked,
  onChoose,
}: {
  title: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selection: Replaceable["node"];
  chosen: string | null;
  locked: (key: string) => string | undefined;
  onChoose: (key: string | null) => void;
}) {
  const lookup = useSpellLookup();
  if (lookup === null) return null;
  const marks: MarkOf = (spell) => {
    const reason = locked(spell.key);
    if (reason) return { kind: "locked", reason, state: "not available" };
    const checked = spell.key === chosen;
    return {
      kind: "box",
      state: checked ? "chosen" : "not chosen",
      box: { checked, name: `Chosen: ${spell.name}`, onChange: (on) => onChoose(on ? spell.key : null) },
    };
  };
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      size="wide"
      fill
      footer={false}
      title={title}
      initialFocus={() => document.querySelector<HTMLElement>(`[${INITIAL_FOCUS}]`)}
    >
      {open && (
        <>
          <SpellPicker selection={selection} lookup={lookup} marks={marks} />
          <div className="flex flex-none justify-end border-t border-rule-strong px-[18px] py-2.5">
            <Button variant="solid" icon="check" onClick={() => onOpenChange(false)}>
              Done
            </Button>
          </div>
        </>
      )}
    </Dialog>
  );
}

const WORDS = {
  spell: {
    title: "Replace a spell",
    old: "Spell to replace",
    next: "New spell",
    known: "You know this spell already.",
    going: "This is the spell you replace.",
  },
  invocation: {
    title: "Replace an invocation",
    old: "Invocation to replace",
    next: "New invocation",
    known: "You know this invocation already.",
    going: "This is the invocation you replace.",
  },
};

/** "Replace a spell": optional. Two choices; with both made, the line shows both names and the X takes it back. */
export function Replace({ item }: { item: Replaceable }) {
  const { run, setSwap } = useLevelUp();
  const lookup = useSpellLookup();
  const id = useId();
  const [side, setSide] = useState<"old" | "next" | null>(null);
  const words = WORDS[item.kind];
  const swap: Replacement = run?.swaps[pathKey(item.path)] ?? { old: null, next: null };
  const done = swap.old !== null && swap.next !== null;
  const nameOf = (key: string | null) => (key === null ? null : (lookup?.(key)?.record.name ?? item.node.options.find((o) => o.key === key)?.name ?? key));
  const known = { ...item.node, options: item.node.options.filter((o) => item.known.includes(o.key)) };
  const now = item.node.selected;
  const lockedOf = (which: "old" | "next") => (key: string) => {
    if (which === "old") return undefined;
    if (key === swap.old) return words.going;
    return key !== swap.next && now.includes(key) ? words.known : undefined;
  };
  const choose = (which: "old" | "next") => (key: string | null) => setSwap(item.path, { ...swap, [which]: key });
  const slot = (which: "old" | "next") => (
    <div className="grid content-start gap-1 border border-rule-strong bg-paper-raised px-3 py-2.5">
      <span className="font-sans text-[12px] tracking-[0.05em] text-ink-muted uppercase">{words[which]}</span>
      <span className="flex min-h-9 items-center justify-between gap-2">
        <span
          className={`min-w-0 text-[17px] leading-tight ${swap[which] ? "font-semibold" : "text-ink-muted"} ${which === "old" && done ? "line-through decoration-1" : ""}`}
        >
          {nameOf(swap[which]) ?? "None"}
        </span>
        <Button
          size="small"
          aria-label={`${swap[which] ? "Change" : "Choose"}: ${words[which]}`}
          onClick={() => setSide(which)}
          className="max-[719px]:min-h-10"
        >
          {swap[which] ? "Change" : "Choose"}
        </Button>
      </span>
    </div>
  );
  return (
    <section aria-labelledby={id} className="space-y-2">
      <h3 id={id} className={HEADING_CLASSES}>
        <span className="min-w-0">{words.title}</span>
        <span className="ml-auto font-normal text-ink-muted">Optional</span>
      </h3>
      <div className="grid gap-2 min-[560px]:grid-cols-[1fr_auto_1fr] min-[560px]:items-center">
        {slot("old")}
        <span aria-hidden="true" className="hidden text-[20px] text-ink-muted min-[560px]:block">
          →
        </span>
        {slot("next")}
      </div>
      <div className="min-h-9">
        <Button
          size="small"
          icon="x"
          disabled={swap.old === null && swap.next === null}
          onClick={() => setSwap(item.path, { old: null, next: null })}
          className="max-[719px]:min-h-10"
        >
          {item.kind === "spell" ? "Keep the old spell" : "Keep the old invocation"}
        </Button>
      </div>
      {item.kind === "spell"
        ? (["old", "next"] as const).map((which) => (
            <OneSpell
              key={which}
              title={words[which]}
              open={side === which}
              onOpenChange={(open) => setSide(open ? which : null)}
              selection={which === "old" ? known : item.node}
              chosen={swap[which]}
              locked={lockedOf(which)}
              onChoose={choose(which)}
            />
          ))
        : (["old", "next"] as const).map((which) => (
            <OneInvocation
              key={which}
              title={words[which]}
              open={side === which}
              onOpenChange={(open) => setSide(open ? which : null)}
              node={item.node}
              options={(which === "old" ? known : item.node).options}
              chosen={swap[which]}
              locked={lockedOf(which)}
              onChoose={choose(which)}
            />
          ))}
    </section>
  );
}

/** The new spells of a level with the list in the page, not behind "Add spells". */
function InPageSpells({ pick, lookup }: { pick: NewPick; lookup: SpellLookup }) {
  const id = useId();
  const { selection } = pick;
  const { select, deselect, replace, pending } = usePick(selection);
  const full = selection.remaining <= 0;
  const marks: MarkOf = (spell) => {
    const name = `Chosen: ${spell.name}`;
    const one = selection.max === 1;
    const locked = full && !spell.selected && !one;
    return {
      kind: "box",
      state: spell.selected ? "chosen" : "not chosen",
      box: {
        checked: spell.selected,
        name,
        busy: pending.has(spell.key),
        disabled: locked,
        description: locked ? "Remove a spell first." : undefined,
        onChange: (on) => (on ? (one ? replace(spell.key) : select(spell.key)) : deselect(spell.key)),
      },
    };
  };
  return (
    <section aria-labelledby={id} className="space-y-2">
      <Heading id={id} selection={selection} />
      <div className="flex h-[380px] flex-col overflow-hidden border border-rule-strong">
        <SpellPicker selection={selection} lookup={lookup} marks={marks} />
      </div>
    </section>
  );
}

/** One new pick of the Spells page: the builder control, or the list in the page. */
export function SpellPick({ pick, inPage }: { pick: NewPick; inPage: boolean }) {
  const id = useId();
  const lookup = useSpellLookup();
  if (lookup === null) return null;
  if (isSpellSelection(pick.selection, lookup))
    return inPage ? (
      <InPageSpells pick={pick} lookup={lookup} />
    ) : (
      <SpellStepSelection selection={pick.selection} addText={pick.selection.max === 1 ? "Add new spell" : "Add new spells"} />
    );
  if (pick.selection.key === "eldritch-invocations") return <InvocationPick selection={pick.selection} />;
  return (
    <section aria-labelledby={id} className="space-y-2">
      <Heading id={id} selection={pick.selection} />
      <SelectionControl selection={pick.selection} />
    </section>
  );
}
