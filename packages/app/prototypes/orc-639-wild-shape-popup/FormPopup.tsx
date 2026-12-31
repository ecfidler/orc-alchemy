// PROTOTYPE (ORC-639), throwaway: the popup that picks a form, in three frames. The list is at the left and the stat
// block of the selected form at the right, as in the Spells panel. At 600px and less they are two views.
import { Button, Checkbox, ChevronButton, Dialog, FramedBox, Label, ListRow, Select, SplitButton, Toggle } from "@orc-alchemy/ui";
import { type ReactNode, useId, useRef, useState } from "react";
import { BoxTag } from "../../src/components/BoxTag.tsx";
import { ListSearch, rowMoves } from "../../src/components/list-parts.tsx";
import { asksFirst, type CastAction, type CastChoices, concentrationQuestion } from "../../src/engine/cast.ts";
import type { SlotGroup } from "../../src/engine/spells.ts";
import { usePhone } from "../../src/state/phone.ts";
import { byCr, CIRCLE_NAME, type Door, type FormGroup, formGroups, isCircleForm } from "./forms.ts";
import { crText, kindLine, MOVES, type Monster, monsterOf } from "./monsters.ts";
import { type Look, StatBlock } from "./StatBlock.tsx";
import { useStart } from "./start.tsx";

export type Frame = "foot" | "top" | "steps";
export type SlotChoice = "split" | "select";

/** What a Transform gives: the form, the items that it wears, and the slot of the cast. */
export interface Transformed {
  form: Monster;
  worn: string[];
  /** The uses of Wild Shape that the form costs. */
  uses: number;
  group: SlotGroup | null;
}

export interface FormPopupProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  door: Door;
  frame: Frame;
  look: Look;
  /** The character has the invented circle, which gives two more forms. */
  circle: boolean;
  /** The uses of Wild Shape that are left, and all of them. null for Unlimited, undefined for a way that spends none. */
  uses?: { left: number; max: number } | null;
  /** What the cast of the spell can spend now, and how the popup shows the choice. */
  cast?: { choices: CastChoices; action: (group: SlotGroup) => CastAction; concentration: string | null; concentrationName: string; choice: SlotChoice };
  /** A line for a way that spends no use and no slot. */
  free?: string;
  atZero: boolean;
  /** The names of the equipped items. */
  equipped: string[];
  /** The menu "Which spell" of "Transformed by a spell". */
  which?: { value: string; options: readonly (readonly [string, string])[]; onChange: (value: string) => void };
  /** The title, when it is not the title of the way. */
  title?: string;
  line?: string;
  onTransform: (result: Transformed) => void;
}

const ROW = "data-form-row";

/** The keys of the seen creatures that the content does not have now. */
const GONE: Record<string, string> = { "ash-elk": "Ash Elk" };

export function FormPopup(props: FormPopupProps) {
  const { open, onOpenChange, door, uses, title = door.title, line = door.line } = props;
  const phone = usePhone();
  const panes = useRef<HTMLDivElement>(null);
  const boxes: [string, string][] = [
    ...(uses === undefined ? [] : [["Uses", uses === null ? "Unlimited" : `${uses.left}/${uses.max}`] as [string, string]]),
    ...door.boxes,
  ];
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      size="wide"
      fill
      footer={false}
      title={title}
      initialFocus={() => panes.current?.querySelector<HTMLElement>("[data-first-focus]") ?? null}
      header={
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2 max-[600px]:gap-x-2.5">
          <div className="min-w-fit flex-1">
            <h2 className="text-[26px] leading-[1.1] font-semibold max-[600px]:text-[22px]">{title}</h2>
            <p className="font-sans text-[13px] text-ink-muted max-[600px]:leading-[1.3]">{line}</p>
          </div>
          <div className="flex gap-2 max-[600px]:gap-3.5">
            {boxes.map(([label, value]) =>
              phone ? (
                <div key={label} className="flex flex-col items-center">
                  <Label>{label}</Label>
                  <span className="text-[17px] leading-[1.2] font-medium tabular-nums">{value}</span>
                </div>
              ) : (
                <FramedBox key={label} label={label} className="min-w-[60px] gap-1 px-2.5 pt-3 pb-1 text-center">
                  <span className="text-[19px] leading-[1.15] font-medium tabular-nums">{value}</span>
                </FramedBox>
              ),
            )}
          </div>
        </div>
      }
    >
      <Body key={door.id} {...props} panes={panes} phone={phone} />
    </Dialog>
  );
}

// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: throwaway prototype
function Body(props: FormPopupProps & { panes: React.RefObject<HTMLDivElement>; phone: boolean }) {
  const { door, circle, which, panes, phone, frame, look } = props;
  const [seen, setSeen] = useStart<string[]>("seen", []);
  const [check, setCheck] = useStart("check", false);
  const [sel, setSel] = useStart<string | null>("sel", null);
  const [text, setText] = useStart("text", "");
  const [moves, setMoves] = useStart<string[]>("moves", []);
  const [type, setType] = useStart<string | null>("type", null);
  // The groups that the user opened or closed.
  const [flipped, setFlipped] = useStart<string[]>("flipped", []);
  const [view, setView] = useStart<"list" | "form">("view", "list");
  const list = useRef<HTMLDivElement>(null);

  const query = { text, moves, type };
  const groups = formGroups(door, door.seen && !check ? seen : null, circle, query);
  const searching = text.trim() !== "" || moves.length > 0 || type !== null;
  // A search opens each group, so that its forms show.
  const isOpen = (group: FormGroup) => !group.closes || searching || flipped.includes(group.id);
  const gone = door.seen && !searching ? seen.filter((key) => GONE[key]) : [];
  const first = groups.find(isOpen)?.forms[0]?.key ?? null;
  const single = door.pool.length === 1;
  const inPool = sel !== null && (GONE[sel] !== undefined || door.pool.some((m) => m.key === sel) || (circle && isCircleForm(sel)));
  const selected = inPool ? sel : single ? door.pool[0].key : first;
  const form = monsterOf(selected);
  const showForm = phone && (view === "form" || single);

  const onSeen = (key: string, on: boolean) => {
    // The form stays selected when it leaves the list.
    setSel(selected);
    setSeen((now) => (on ? [...now, key] : now.filter((k) => k !== key)));
  };
  const pick = (key: string) => {
    setSel(key);
    if (phone) setView("form");
  };
  const types = [...new Set(door.pool.map((m) => m.type ?? ""))].sort();
  const row = (key: string, name: string, m: Monster | undefined, given = false) => (
    <Row
      key={key}
      id={key}
      name={name}
      m={m}
      selected={key === selected}
      check={check && !given ? { on: seen.includes(key), set: (on) => onSeen(key, on) } : null}
      indent={check}
      onPick={() => pick(key)}
      onFocusRow={() => !phone && setSel(key)}
    />
  );

  return (
    <>
      {(door.seen || which) && (
        <div className="flex flex-none flex-wrap items-center gap-x-4 gap-y-1 border-b border-rule bg-panel px-[18px] py-2 font-sans text-[13px] max-[600px]:px-4 max-[600px]:py-1">
          {which && (
            <label className="flex items-center gap-2.5">
              <Label>Which spell</Label>
              <Select value={which.value} options={which.options} onValueChange={which.onChange} className="min-w-[170px]" />
            </label>
          )}
          {door.seen && (
            <>
              <Button
                size="small"
                icon={check ? "check" : "pencil"}
                className="max-[600px]:min-h-10"
                onClick={() => {
                  setSel(selected);
                  setCheck(!check);
                }}
              >
                {check ? "Done" : "Choose forms"}
              </Button>
              {check && <span>Check the creatures that your character has seen.</span>}
            </>
          )}
        </div>
      )}
      <div
        ref={panes}
        className={`grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] max-[600px]:grid-cols-[minmax(0,1fr)] ${single ? "grid-cols-[minmax(0,1fr)]" : "grid-cols-[minmax(240px,340px)_minmax(0,1fr)]"}`}
      >
        {!single && (
          <div
            ref={list}
            data-pane="list"
            hidden={showForm}
            onKeyDown={rowMoves(ROW)}
            className="min-h-0 scroll-pt-12 overflow-y-auto border-r border-rule-strong pr-4 pb-10 pl-[18px] max-[600px]:border-r-0 max-[600px]:px-4"
          >
            <ListSearch label="Search forms" mark="data-form-search" query={text} onQueryChange={setText} rows={list} rowAttribute={ROW} />
            <div className="flex flex-wrap items-center gap-1.5 pt-1.5 pb-1">
              {MOVES.map(([word]) => (
                <Toggle
                  key={word}
                  pressed={moves.includes(word)}
                  onPressedChange={(on) => setMoves((now) => (on ? [...now, word] : now.filter((w) => w !== word)))}
                  className="!min-h-7 !px-2.5 !py-0.5 !text-[13px] max-[600px]:!min-h-10"
                >
                  {word}
                </Toggle>
              ))}
              {door.types && (
                <Select
                  aria-label="Creature type"
                  value={type}
                  options={[[null, "All types"], ...types.map((t) => [t, t.charAt(0).toUpperCase() + t.slice(1).replace(/-/g, " ")] as const)]}
                  onValueChange={setType}
                  className="min-w-[130px] flex-1"
                />
              )}
            </div>
            {door.seen && !check && !searching && seen.length === 0 && (
              <p className="py-3 [text-wrap:pretty]">This character has no seen forms. Select "Choose forms" to check the creatures that they have seen.</p>
            )}
            {searching && groups.length === 0 && <p className="py-3">No forms found.</p>}
            {groups.map((group) => (
              <Group
                key={group.id}
                group={group}
                open={isOpen(group)}
                onOpenChange={(on) => setFlipped((now) => (on ? [...now, group.id] : now.filter((id) => id !== group.id)))}
              >
                {group.subs ? (
                  byCr(group.forms).map(([cr, forms]) => (
                    <div key={crText(cr)}>
                      <p className="border-b border-rule pt-2.5 pb-1">
                        <Label>{cr === undefined ? "--" : `CR ${crText(cr)}`}</Label>
                      </p>
                      <ul role="list">{forms.map((m) => row(m.key, m.name, m))}</ul>
                    </div>
                  ))
                ) : (
                  <ul role="list">{group.forms.map((m) => row(m.key, m.name, m, group.id === "circle"))}</ul>
                )}
              </Group>
            ))}
            {gone.length > 0 && (
              <Group group={{ id: "gone", heading: "--", name: "No challenge rating", forms: [], closes: false }} open onOpenChange={() => {}}>
                <ul role="list">{gone.map((key) => row(key, GONE[key], undefined))}</ul>
              </Group>
            )}
          </div>
        )}
        <div data-pane="form" hidden={phone && !showForm} className="flex min-h-0 min-w-0 flex-col">
          {form ? (
            <FormPane
              {...props}
              form={form}
              look={look}
              frame={frame}
              seenBox={door.seen && !isCircleForm(form.key) ? { on: seen.includes(form.key), set: (on) => onSeen(form.key, on) } : null}
              back={showForm && !single ? () => setView("list") : null}
              phone={phone}
            />
          ) : (
            <div className="overflow-y-auto pt-[18px] pr-[22px] pb-10 pl-[26px] max-[600px]:px-4">
              {showForm && <Back onClick={() => setView("list")} />}
              {selected && GONE[selected] ? (
                <>
                  <h3 className="text-[26px] leading-[1.15] font-semibold">{GONE[selected]}</h3>
                  <p className="mt-2.5">This creature is not in your content. Turn its pack on in My Content to see its stat block.</p>
                </>
              ) : (
                <p className="text-ink-muted">Select a form to read its stat block.</p>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

const Back = ({ onClick }: { onClick: () => void }) => (
  <Button variant="link" icon="left" className="mb-3 self-start font-sans text-[13px] max-[600px]:min-h-10" onClick={onClick}>
    Back to the list
  </Button>
);

function Group({ group, open, onOpenChange, children }: { group: FormGroup; open: boolean; onOpenChange: (open: boolean) => void; children: ReactNode }) {
  const id = useId();
  const heading = (
    <span className={`${group.subs ? "text-lg" : "text-xl"} leading-[1.2] font-semibold`} role={group.name ? "img" : undefined} aria-label={group.name}>
      {group.heading}
    </span>
  );
  return (
    <div role="group" aria-labelledby={id}>
      <div className="sticky top-0 z-[2] border-b-[1.5px] border-ink bg-paper pt-3.5 pb-[5px]">
        <h3 id={id}>
          {group.closes ? (
            <ChevronButton name={group.heading} open={open} onOpenChange={onOpenChange}>
              {heading}
            </ChevronButton>
          ) : (
            heading
          )}
        </h3>
      </div>
      {open && children}
    </div>
  );
}

function Row({
  id,
  name,
  m,
  selected,
  check,
  indent,
  onPick,
  onFocusRow,
}: {
  id: string;
  name: string;
  /** Undefined for a creature that is not in the content. */
  m: Monster | undefined;
  selected: boolean;
  check: { on: boolean; set: (on: boolean) => void } | null;
  indent: boolean;
  onPick: () => void;
  onFocusRow: () => void;
}) {
  const tags = m ? MOVES.flatMap(([word, test]) => (test(m) ? [word] : [])) : [];
  return (
    <li className={indent ? "relative" : undefined}>
      {check && (
        <span className="absolute top-[11px] left-1.5 z-[1] flex" onMouseDown={(event) => event.preventDefault()}>
          <Checkbox
            aria-label={`Seen: ${name}`}
            checked={check.on}
            tabIndex={-1}
            onCheckedChange={check.set}
            className="relative before:absolute before:-inset-[8.5px] before:content-['']"
          />
        </span>
      )}
      <ListRow
        currentLook="tint"
        {...{ [ROW]: id, "data-first-focus": selected ? "" : undefined }}
        tabIndex={selected ? 0 : -1}
        aria-current={selected ? "true" : undefined}
        onClick={onPick}
        onFocus={onFocusRow}
        onKeyDown={(event) => {
          if (check && event.key === " ") {
            event.preventDefault();
            check.set(!check.on);
          }
        }}
        className={`gap-x-2 py-[5px] pr-1.5 ${indent ? "pl-[30px]" : "pl-1.5"}`}
      >
        <span className={`min-w-0 [overflow-wrap:anywhere] ${m ? "" : "text-ink-muted"} ${selected ? "font-semibold" : ""}`}>
          {name}
          {!m && <span className="font-normal"> (not in your content)</span>}
        </span>
        <span className="flex gap-1">
          {tags.map((tag) => (
            <BoxTag key={tag}>{tag}</BoxTag>
          ))}
        </span>
      </ListRow>
    </li>
  );
}

type PaneProps = FormPopupProps & {
  form: Monster;
  /** The checkbox "Seen", for a way that uses the seen list. */
  seenBox: { on: boolean; set: (on: boolean) => void } | null;
  back: (() => void) | null;
  phone: boolean;
};

/** Why the character cannot transform into the form now, or null. */
function refusal({ door, uses, cast, atZero, seenBox }: PaneProps, cost: number): string | null {
  if (atZero) return "You cannot transform at 0 hit points.";
  if (uses && uses.left === 0) return "No uses of Wild Shape left. They come back after a short or long rest.";
  if (uses && uses.left < cost) return `This form requires ${cost} uses of Wild Shape. You have ${uses.left} left.`;
  if (cast?.choices.kind === "slots" && cast.choices.none) return cast.choices.hint;
  if (door.seen && seenBox && !seenBox.on) return "Check this form as seen first.";
  return null;
}

/** What the Transform spends. */
function costLine({ uses, cast, free }: PaneProps, cost: number): string {
  if (free) return free;
  if (uses === null) return "Your uses of Wild Shape are unlimited.";
  if (uses) return `Spends ${cost > 1 ? `${cost} uses of ` : ""}Wild Shape (${uses.left} of ${uses.max} left).`;
  return cast?.choices.kind === "slots" ? cast.choices.hint : "";
}

// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: throwaway prototype
function FormPane(props: PaneProps) {
  const { form, look, frame, door, cast, circle, equipped, onTransform, seenBox, back, phone } = props;
  const [worn, setWorn] = useStart<string[]>("worn", []);
  const [itemsOpen, setItemsOpen] = useStart("items-open", false);
  const [step, setStep] = useStart("step", false);
  const [ask, setAsk] = useState<{ group: SlotGroup } | null>(null);
  const [slot, setSlot] = useStart<SlotGroup | null>("slot", null);
  const hintId = useId();
  const headingId = useId();
  const cost = circle && isCircleForm(form.key) ? 2 : 1;
  const reason = refusal(props, cost);
  // The limits of Wild Shape do not apply to the forms that the circle gives.
  const limits = circle && isCircleForm(form.key) ? [] : door.limits(form);
  const choices = cast?.choices.kind === "slots" ? cast.choices : null;
  const slots = choices
    ? [
        ...(choices.main ? [{ group: choices.main.group, label: `${choices.main.level}th level`, left: choices.main.left }] : []),
        ...(choices.menu ?? []).map((e) => ({ group: e.group, label: e.label, left: e.left })),
      ]
    : [];
  const lowest = slots.find((s) => s.left > 0)?.group ?? null;
  const asSelect = cast?.choice === "select" && slots.length > 0;

  const finish = (group: SlotGroup | null) => {
    setStep(false);
    onTransform({ form, worn: door.items ? worn : [], uses: cost, group });
  };
  const transform = (group: SlotGroup | null) => {
    if (cast && group !== null && asksFirst(cast.action(group), cast.concentration)) return setAsk({ group });
    finish(group);
  };
  const question = cast && ask ? concentrationQuestion(cast.action(ask.group), cast.concentrationName) : null;

  const transformButton = (run: (group: SlotGroup | null) => void) =>
    cast && !asSelect && choices ? (
      <SplitButton
        aria-label={`Transform into ${form.name}`}
        onClick={() => run(choices.main?.group ?? null)}
        disabled={reason !== null || !choices.main || choices.main.left === 0}
        aria-describedby={hintId}
        menuLabel="Cast at a higher level"
        items={choices.menu?.map((entry) => ({ value: entry.group, label: entry.label, aside: entry.leftText, disabled: entry.left === 0 }))}
        onPick={(group) => run(group)}
        menuDisabled={reason !== null}
      >
        Transform
      </SplitButton>
    ) : (
      <Button
        variant="solid"
        disabled={reason !== null}
        aria-describedby={hintId}
        className="max-[600px]:min-h-10"
        onClick={() => run(asSelect ? (slot ?? lowest) : (choices?.main?.group ?? null))}
      >
        Transform
      </Button>
    );

  const slotSelect = asSelect && (
    <label className="flex items-center gap-2">
      <Label>Spell slot</Label>
      <Select
        value={slot ?? lowest}
        options={slots.filter((s) => s.left > 0).map((s) => [s.group, `${s.label} (${s.left} left)`] as const)}
        onValueChange={(group) => setSlot(group)}
        className="min-w-[150px]"
      />
    </label>
  );

  const hint = (
    <div id={hintId} className="font-sans text-[12.5px] leading-[19px] text-ink-muted">
      {limits.map((line) => (
        <p key={line} className="font-semibold text-ink">
          {line}
        </p>
      ))}
      <p className="min-h-[19px]">{reason ?? (asSelect ? "" : costLine(props, cost))}</p>
    </div>
  );

  const wornText =
    "Items you choose here work as normal. The rest merge into your new form and have no effect until you turn back. Ask your DM for approval to make sure your new form can utilize these items properly.";
  const itemChecks = (
    <div className="flex flex-col gap-2 font-sans text-[13.5px]">
      <div className="flex flex-wrap gap-x-5 gap-y-1.5">
        {equipped.map((name) => (
          <Checkbox
            key={name}
            label={name}
            checked={worn.includes(name)}
            className="gap-2.5 max-[600px]:min-h-10"
            onCheckedChange={(on) => setWorn((now) => (on ? [...now, name] : now.filter((n) => n !== name)))}
          />
        ))}
      </div>
      <p className="text-[12.5px] leading-[1.45] text-ink-muted [text-wrap:pretty]">{wornText}</p>
    </div>
  );
  const merges = "Your items merge into this form and have no effect until you turn back.";
  // The items open above the line, so the chevron points up when they are open.
  const itemsHeading = (
    <span className="items-above">
      <ChevronButton name="Unmerged items" open={itemsOpen} onOpenChange={setItemsOpen}>
        <span className="font-sans text-[13.5px] font-semibold">Unmerged items{worn.length > 0 ? `: ${worn.join(", ")}` : ""}</span>
      </ChevronButton>
    </span>
  );

  const nameBlock = (
    <>
      <h3 id={headingId} className="text-[26px] leading-[1.15] font-semibold text-balance break-words">
        {form.name}
      </h3>
      <p className="mt-0.5 italic">{kindLine(form)}</p>
      {form.pack && <p className="mt-1.5 font-sans text-[12.5px] text-ink-muted">From {form.pack}</p>}
      {circle && isCircleForm(form.key) && (
        <p className="mt-1.5 font-sans text-[12.5px] text-ink-muted">From {CIRCLE_NAME}. You do not need to have seen it.</p>
      )}
    </>
  );
  const block = (
    <>
      {seenBox && (
        <div className="mt-2.5 font-sans text-[13.5px]">
          <Checkbox label="Seen" checked={seenBox.on} onCheckedChange={seenBox.set} className="gap-2.5 max-[600px]:min-h-10" />
        </div>
      )}
      {frame === "top" && (
        <div className="mt-3 border-y border-rule-strong py-2.5">
          {door.items ? (
            <>
              <p className="mb-2 font-sans text-[13.5px] font-semibold">Unmerged items</p>
              {itemChecks}
            </>
          ) : (
            <p className="font-sans text-[13px] text-ink-muted">{merges}</p>
          )}
        </div>
      )}
      <StatBlock m={form} look={look} />
      <p className="mt-6 font-sans text-[13px]">
        {/* biome-ignore lint/a11y/useValidAnchor: the entry of a monster does not exist yet */}
        <a href="#compendium" className="underline underline-offset-2" onClick={(event) => event.preventDefault()}>
          Open in the Compendium
        </a>
      </p>
    </>
  );

  return (
    <>
      <section aria-labelledby={headingId} className="min-h-0 min-w-0 flex-1 overflow-y-auto pt-[18px] pr-[22px] pb-10 pl-[26px] max-[600px]:px-4">
        {back && <Back onClick={back} />}
        {frame === "foot" ? (
          nameBlock
        ) : (
          <div className="flex flex-wrap items-start justify-between gap-x-[18px] gap-y-2.5">
            <div className="min-w-[12rem] flex-1">{nameBlock}</div>
            <div className="flex w-[17rem] max-w-full flex-col items-end gap-1 text-right max-[600px]:w-full max-[600px]:items-start max-[600px]:text-left">
              {frame === "steps" ? transformButton(() => setStep(true)) : transformButton(transform)}
              {hint}
            </div>
          </div>
        )}
        {block}
      </section>
      {frame === "foot" && (
        <div className="flex-none border-t border-rule-strong bg-panel py-2.5 pr-[22px] pl-[26px] max-[600px]:px-4">
          {door.items && itemsOpen && <div className="max-h-[40dvh] overflow-y-auto pb-2">{itemChecks}</div>}
          <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2">
            <div className="flex min-w-[13rem] flex-1 flex-col gap-0.5">
              {door.items ? itemsHeading : <p className="font-sans text-[12.5px] leading-[19px] text-ink-muted">{merges}</p>}
              {hint}
            </div>
            <div className={`flex flex-wrap items-center gap-x-4 gap-y-2 ${phone && slotSelect ? "w-full" : ""}`}>
              {slotSelect}
              {transformButton(transform)}
            </div>
          </div>
        </div>
      )}
      {frame === "steps" && (
        <Dialog
          open={step}
          onOpenChange={setStep}
          size="narrow"
          title={`Transform into ${form.name}?`}
          actions={
            <Button variant="solid" onClick={() => transform(choices?.main?.group ?? null)}>
              Transform
            </Button>
          }
        >
          <p className="mb-2.5 font-semibold">Unmerged items</p>
          {itemChecks}
          <p className="mt-4">{costLine(props, cost)}</p>
        </Dialog>
      )}
      <Dialog
        open={question !== null}
        onOpenChange={(on) => on || setAsk(null)}
        size="narrow"
        title={question?.title ?? ""}
        initialFocus="cancel"
        actions={
          <Button
            variant="solid"
            icon="check"
            onClick={() => {
              const group = ask?.group ?? null;
              setAsk(null);
              finish(group);
            }}
          >
            {question?.action}
          </Button>
        }
      >
        <p className="max-w-[46ch]">{question?.text}</p>
      </Dialog>
    </>
  );
}
