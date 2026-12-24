// The optional replacement on the page Spells of the Level up popup (ORC-608, docs/design/level-up.md, "Replacing a spell
// or an invocation"): two boxes, the pick that goes and the pick that comes, each with a button that opens its list with
// the texts, and the button that keeps the old pick. The rules are in engine/level-up-replacement.ts.
import { Button, useConfirm } from "@orc-alchemy/ui";
import { type ReactNode, type RefObject, useId, useMemo, useRef, useState } from "react";
import { useBuilderStatus } from "../components/builder-context.tsx";
import { RemovedPicks } from "../components/ChangeQuestion.tsx";
import { InvocationDialog, useInvocationList, useInvocationTexts } from "../components/InvocationPick.tsx";
import { OptionTextList, useActionFocus } from "../components/OptionTextPick.tsx";
import { lockedMark, onePickMark, SpellDialog, SpellDialogBody } from "../components/SpellPicker.tsx";
import { Comma, HEADING_CLASSES } from "../components/selection-heading.tsx";
import { usePendingMutation } from "../components/use-mutation.ts";
import type { BuilderOption } from "../engine/builder.ts";
import { engine } from "../engine/engine.ts";
import type { ReplacementKind } from "../engine/level-up.ts";
import {
  keepOldPick,
  type LevelUpDraft,
  pickReplacement,
  type ReplacementList,
  type ReplacementSide,
  replacementLocks,
  replacementQuestion,
} from "../engine/level-up-replacement.ts";
import { optionSpellGroups } from "../engine/spell-list.ts";
import { splitLevelPrefix } from "../engine/spells.ts";
import { useBuilderContent } from "../state/builder-character.tsx";
import { useSpellLookup } from "../state/spell-records.ts";
import type { LevelUpFrame } from "./frame.ts";

type Side = "old" | "next";

/** `closed` is the reason of a list that is closed. A class has only one list of invocations, so that kind has none. */
const WORDS: Record<ReplacementKind, { title: string; old: string; next: string; keep: string; closed?: string }> = {
  spell: {
    title: "Replace a spell",
    old: "Spell to replace",
    next: "New spell",
    keep: "Keep the old spell",
    closed: "You can replace only one spell at each level.",
  },
  invocation: {
    title: "Replace an invocation",
    old: "Invocation to replace",
    next: "New invocation",
    keep: "Keep the old invocation",
  },
};

export interface ReplacePartProps {
  frame: LevelUpFrame;
  list: ReplacementList;
  /** Gets the draft with the replacement changed. */
  onReplace: (draft: LevelUpDraft) => void;
}

const NO_LOCKS: ReadonlyMap<string, string> = new Map();
/** The id of "Keep the old spell" while it is busy. The key of an option has no space, so it is no key. */
const KEEP = "keep the old one";
/** The id of the button of the new side while its locks are on their way. */
const OPEN_NEXT = "open the new side";

export function ReplacePart({ frame, list, onReplace }: ReplacePartProps) {
  const { before, after, replacements } = frame;
  const id = useId();
  const words = WORDS[list.kind];
  const content = useBuilderContent();
  const say = useBuilderStatus();
  const [confirm, question] = useConfirm();
  const { pending, whileBusy } = usePendingMutation();
  const [open, setOpen] = useState<Side | null>(null);
  // The locks of the invocations ask the engine about each option, so the list for the new side finds them at its open
  // and keeps them.
  const [locks, setLocks] = useState(NO_LOCKS);
  const buttons = { old: useRef<HTMLButtonElement>(null), next: useRef<HTMLButtonElement>(null) };

  const openList = (side: Side) => {
    if (side === "old") return setOpen("old");
    whileBusy(OPEN_NEXT, () => {
      setLocks(replacementLocks(engine(), after, list, content));
      setOpen("next");
    });
  };

  /** Picks a side, or with null takes the replacement back. It asks first when picks of the player go with it. */
  const change = async (side: ReplacementSide | null, finalFocus?: RefObject<HTMLElement | null>) => {
    const goes = replacementQuestion(before.steps, after.steps, list, side);
    if (goes !== null) {
      const title = `Replace ${goes.goes} with ${goes.comes}?`;
      if (!(await confirm(title, "Replace", undefined, { body: <RemovedPicks rows={goes.rows} />, finalFocus }))) return;
    }
    const draft = { entity: after.entity, replacements };
    if (side === null) return onReplace(keepOldPick(before.entity, draft, list));
    const { refused, ...picked } = pickReplacement(engine(), before.entity, draft, list, side, content);
    onReplace(picked);
    if (refused !== undefined) say(refused, "error");
  };
  const pick = (side: Side) => (key: string, finalFocus?: RefObject<HTMLElement | null>) =>
    whileBusy(key, () => void change(side === "old" ? { old: key } : { next: key }, finalFocus));

  const hasOther = frame.replacementLists.filter(({ kind }) => kind === list.kind).length > 1;
  const isMade = list.old !== null && list.next !== null;
  const box = (side: Side) => {
    const picked = (side === "old" ? list.known : list.options).find((option) => option.selected);
    const name = picked && splitLevelPrefix(picked.name).name;
    return (
      <div className="grid content-start gap-1 border border-rule-strong bg-paper-raised px-3 py-2.5">
        <span className="font-sans text-[12px] tracking-[0.05em] text-ink-muted uppercase">{words[side]}</span>
        <span className="flex min-h-9 items-center justify-between gap-2">
          <span className={`min-w-0 text-[17px] leading-tight ${name === undefined ? "text-ink-muted" : "font-semibold"}`}>
            {name === undefined ? "None" : side === "old" && isMade ? <s className="decoration-1">{name}</s> : name}
          </span>
          <Button
            ref={buttons[side]}
            size="small"
            aria-haspopup="dialog"
            aria-label={`${name === undefined ? "Choose" : "Change"}: ${words[side]}`}
            aria-busy={(side === "next" && pending.has(OPEN_NEXT)) || undefined}
            aria-describedby={list.closed ? `${id}-closed` : undefined}
            disabled={list.closed}
            onClick={() => openList(side)}
          >
            {name === undefined ? "Choose" : "Change"}
          </Button>
        </span>
      </div>
    );
  };
  const listDialog = (side: Side) => {
    const props: SideListProps = {
      open: open === side,
      onOpenChange: (next) => setOpen(next ? side : null),
      title: words[side],
      options: side === "old" ? list.known : list.options,
      picked: list[side],
      locks: side === "old" ? NO_LOCKS : locks,
      onPick: pick(side),
      pending,
      button: buttons[side],
    };
    return list.kind === "spell" ? <SpellSide {...props} /> : <InvocationSide {...props} />;
  };

  return (
    <section aria-labelledby={id} className="space-y-2">
      <h3 id={id} className={HEADING_CLASSES}>
        <span className="min-w-0">
          {words.title}
          <Comma />
        </span>
        <span className="ml-auto font-normal text-ink-muted">Optional</span>
      </h3>
      <div className="grid gap-2 min-[560px]:grid-cols-[1fr_auto_1fr] min-[560px]:items-center">
        {box("old")}
        <span className="justify-self-center text-[20px] leading-none text-ink-muted">
          <span aria-hidden="true" className="block max-[559px]:rotate-90">
            →
          </span>
          <span className="sr-only">to</span>
        </span>
        {box("next")}
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {/* It keeps the focus after the click that disables it. */}
        <Button
          size="small"
          icon="x"
          focusableWhenDisabled
          disabled={list.old === null && list.next === null}
          aria-busy={pending.has(KEEP) || undefined}
          onClick={() => whileBusy(KEEP, () => void change(null))}
        >
          {words.keep}
        </Button>
        {/* Its place is there before it shows, so a pick in the other list does not move the page. */}
        {hasOther && (
          <span id={`${id}-closed`} className={`font-sans text-[13px] text-ink-muted ${list.closed ? "" : "invisible"}`}>
            {words.closed}
          </span>
        )}
      </div>
      {listDialog("old")}
      {listDialog("next")}
      {question}
    </section>
  );
}

/** The list of one side of the replacement. */
interface SideListProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  options: BuilderOption[];
  /** The key of the option of the side, or null. */
  picked: string | null;
  /** Why an option cannot be picked, by its key. */
  locks: ReadonlyMap<string, string>;
  /** `finalFocus` gets the focus after the question. */
  onPick: (key: string, finalFocus?: RefObject<HTMLElement | null>) => void;
  pending: ReadonlySet<string>;
  /** The button that opened the list: it gets the focus back. */
  button: RefObject<HTMLButtonElement | null>;
}

/** The spells in the popup of "Add spells". The box of a spell picks it in the place of the last one. */
function SpellSide({ open, onOpenChange, title, options, picked, locks, onPick, pending, button }: SideListProps): ReactNode {
  const lookup = useSpellLookup();
  const groups = useMemo(() => optionSpellGroups({ name: title, options }, lookup), [title, options, lookup]);
  if (lookup === null) return null;
  return (
    <SpellDialog open={open} onOpenChange={onOpenChange} title={title} finalFocus={() => button.current}>
      {(parts) => (
        <SpellDialogBody
          {...parts}
          groups={groups}
          lookup={lookup}
          at={picked === null ? undefined : { key: picked, source: title }}
          marks={(spell) => {
            const reason = locks.get(spell.key);
            return reason === undefined ? onePickMark(spell, onPick, pending) : lockedMark(reason);
          }}
        />
      )}
    </SpellDialog>
  );
}

/** The invocations in their wide dialog. A text file that cannot load leaves the names, so the player can still pick. */
function InvocationSide({ open, onOpenChange, title, button, ...list }: SideListProps) {
  return (
    <InvocationDialog open={open} onOpenChange={onOpenChange} title={title} finalFocus={button}>
      <InvocationSideList title={title} {...list} />
    </InvocationDialog>
  );
}

function InvocationSideList({ title, options, picked, locks, onPick, pending }: Omit<SideListProps, "open" | "onOpenChange" | "button">) {
  const { value: srd = [] } = useInvocationTexts();
  const parts = useInvocationList(srd);
  const focus = useActionFocus(picked === null ? [] : [picked]);
  return (
    <OptionTextList
      {...parts}
      label={title}
      options={options}
      reasonOf={({ key }) => locks.get(key)}
      pending={pending}
      focus={focus}
      onChoose={(key) => onPick(key, focus.next)}
    />
  );
}
