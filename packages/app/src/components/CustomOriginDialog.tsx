// Custom Origin (ORC-138): the fixed last row of the race list (ORC-348) shows what a custom origin is, and its button
// opens a guided dialog. The user picks a race, moves its ability score increases, and swaps its languages and
// proficiencies. The dialog changes a draft of the character, and Save makes the draft the character. The reads and the
// changes are in engine/custom-origin.ts. docs/design/homebrew-forms.md, "Custom Origin", is the spec.

import { Button, Dialog, type ListItem, ListModal, type ListPanelPlace, Select, Token, Tokens, useConfirm } from "@orc-alchemy/ui";
import { type ReactNode, useMemo, useRef, useState } from "react";
import { type BuilderSelection, pickName } from "../engine/builder.ts";
import { evaluationOf, optionsOf } from "../engine/character-2014.ts";
import { isCustomCopy } from "../engine/custom.ts";
import {
  hasCustomOrigin,
  lostPicks,
  type OriginChoice,
  type OriginSlot,
  originSlots,
  RACE_TYPE,
  raceOf,
  raceTitle,
  raisesEachAbility,
  subraceOf,
  withRace,
  withSlotChoice,
  withSubrace,
} from "../engine/custom-origin.ts";
import type { Content } from "../engine/engine.ts";
import type { Entity2014 } from "../engine/engine-2014.ts";
import { hasHeldElsewhere } from "../engine/held-elsewhere.ts";
import type { OptionDetail } from "../engine/origin-detail.ts";
import { subracesOf } from "../engine/race-step.ts";
import { sameJson } from "../engine/same-json.ts";
import type { Ability } from "../engine/sheet.ts";
import { ABILITIES } from "../engine/sheet-text.ts";
import { useBuilderCharacter, useBuilderCharacterStore, useBuilderContent, useBuilderEvaluation } from "../state/builder-character.tsx";
import { Help, Section } from "./builders/fields.tsx";
import { TOOL_ITEMS } from "./builders/modifier-kinds.tsx";
import type { GuidedEdit } from "./CustomizeDialog.tsx";
import { STAY_IS_STRONG, useUnloadWarning } from "./leave-guard.tsx";
import type { MainPickRow } from "./MainPick.tsx";
import { OptionDetailView } from "./OptionDetail.tsx";

/** The value of the Subrace select for no subrace. A subrace key is the key of a name, which has no space. */
const NO_SUBRACE = "no subrace";

/** What the panel of the Custom Origin row says a custom origin is (docs/design/character-builder.md, "Custom Origin"). */
const ROW_TEXT =
  "Choose a race for this character. Move its ability score increases, and swap its languages and proficiencies for others. The race keeps its other traits and choices.";

/** The detail of the Custom Origin row: ROW_TEXT as its description, with no facts and no traits. */
const ROW_DETAIL: OptionDetail = { description: ROW_TEXT, facts: [], traits: [] };

/** A list of more than this many options has a search field (docs/design/homebrew-forms.md, "Picker"). */
const SEARCH_FROM = 20;

/** Our own words for the optional rule; Tasha's Cauldron of Everything is not SRD content. */
const NOTE = (
  <>
    Custom Origin follows the optional rule "Customizing Your Origin" in <cite>Tasha's Cauldron of Everything</cite> (page 8). Ask your DM before you use it.
    Choose a race, then move its ability score increases and swap its languages and proficiencies for others. Save changes the race for this character only.
  </>
);

/** The heading of the options in a list of a slot, in their order. A slot of a weapon has the weapons, then the tools. */
const TOOL_RANK = new Map(TOOL_ITEMS.map(({ key }, i) => [key, i]));
const WEAPONS = "Weapons";
const OTHER_TOOLS = "Other tools";
function groupOf({ kind, value }: OriginChoice): string | undefined {
  if (kind === "weapon") return WEAPONS;
  return kind === "tool" ? (TOOL_ITEMS[TOOL_RANK.get(value) ?? -1]?.group ?? OTHER_TOOLS) : undefined;
}
const GROUPS = [WEAPONS, ...new Set(TOOL_ITEMS.map(({ group }) => group ?? OTHER_TOOLS))];
const byGroupAndName = (a: OriginChoice, b: OriginChoice) =>
  GROUPS.indexOf(groupOf(a) ?? WEAPONS) - GROUPS.indexOf(groupOf(b) ?? WEAPONS) || a.name.localeCompare(b.name);

export interface CustomOriginDialogProps {
  open: boolean;
  /** The character as the dialog opens. */
  character: Entity2014;
  content: Content;
  /** The race that the dialog opens on, or null to let the user choose one. */
  initialRace: string | null;
  /** The races that the user can choose: those of the race list, without the copies of Customize. */
  bases: { key: string; name: string }[];
  /** The names of the picks at the paths, for the line of the picks that Save removes. */
  nameOf: (path: string[]) => string;
  /** Stores the changed character. */
  onSave: (entity: Entity2014, race: string) => void;
  /** Closes the dialog without a save. With changes, the dialog asks first. */
  onClose: () => void;
  finalFocus?: () => HTMLElement | null;
}

/**
 * The guided dialog, one page that scrolls: the note, the base race, the ability bonuses, the languages and the
 * proficiencies. Save is disabled until a base race is set and one value differs from the race's. It is on too when the
 * user puts back each value of a custom origin, so that the character has the plain race again. Mount the dialog again
 * (a new key) for each open.
 */
export function CustomOriginDialog({ open, character, content, initialRace, bases, nameOf, onSave, onClose, finalFocus }: CustomOriginDialogProps) {
  const [draft, setDraft] = useState({ race: initialRace, entity: character });
  const [error, setError] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();
  const options = optionsOf(content);
  const { race, entity } = draft;
  const base = bases.find(({ key }) => key === race);
  const build = useMemo(() => evaluationOf(entity, content), [entity, content]);
  const hadSwaps = useMemo(() => hasCustomOrigin(evaluationOf(character, content).built), [character, content]);
  const removes = useMemo(() => [...new Set(lostPicks(character, entity).map(nameOf))], [character, entity, nameOf]);
  const subraces = base ? subracesOf(base.key, options) : [];
  const changed = race !== initialRace || !sameJson(entity, character);
  const differs = hasCustomOrigin(build.built);
  const canSave = base !== undefined && (differs || (hadSwaps && race === raceOf(character)));
  useUnloadWarning(open && changed);

  async function close() {
    if (changed && !(await confirm("This custom origin has changes that are not saved. Close anyway?", "Close", "Stay", STAY_IS_STRONG))) return;
    onClose();
  }

  /** Changes the draft. A refusal of the engine shows its message, and the draft stays. */
  function change(next: () => { race: string | null; entity: Entity2014 }) {
    setError(null);
    try {
      setDraft(next());
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) void close();
      }}
      title="Custom Origin"
      finalFocus={finalFocus}
      actions={
        <Button variant="solid" icon="check" disabled={!canSave} onClick={() => base && onSave(entity, base.key)}>
          Save
        </Button>
      }
    >
      <div className="space-y-4">
        <p role="note" className="text-ink-muted">
          {NOTE}
        </p>
        {removes.length > 0 && (
          <p role="note" className="text-warning">
            Save removes these picks of the character: {removes.join(", ")}.
          </p>
        )}
        <Section legend="Base race">
          <Select
            aria-label="Base race"
            value={base?.key ?? null}
            options={bases.map(({ key, name }) => [key, name] as const)}
            placeholder="Choose a race…"
            // The race of the character keeps its picks, so each choice starts from the character.
            onValueChange={(key) => key !== race && change(() => ({ race: key, entity: withRace(character, key, options) }))}
            className="max-w-full"
          />
          {base && subraces.length > 1 && (
            <Select
              aria-label="Subrace"
              value={subraceOf(entity) ?? NO_SUBRACE}
              options={[[NO_SUBRACE, "No subrace"] as const, ...subraces.map(({ key, name }) => [key, name] as const)]}
              onValueChange={(key) => change(() => ({ race, entity: withSubrace(entity, key === NO_SUBRACE ? null : key, options) }))}
              className="mt-[6px] max-w-full"
            />
          )}
        </Section>
        {base && (
          <Slots
            raceName={base.name}
            slots={originSlots(build)}
            isFixed={raisesEachAbility(build.built)}
            leavesOut={hasHeldElsewhere(build.contributions)}
            onPick={(slot, key) => change(() => ({ race, entity: withSlotChoice(entity, slot, key, options) }))}
          />
        )}
        {base && !canSave && <p className="text-ink-muted">Nothing differs from {base.name} yet. Change one value to save.</p>}
        {error && <p role="alert">{error}</p>}
      </div>
      {confirmDialog}
    </Dialog>
  );
}

const slotId = ({ path }: OriginSlot) => path.join("/");

/** The sections of the slots: the ability bonuses, the languages and the proficiencies. */
function Slots({
  raceName,
  slots,
  isFixed,
  leavesOut,
  onPick,
}: {
  raceName: string;
  slots: OriginSlot[];
  /** True when the race raises each of the six abilities, so that no increase can move. */
  isFixed: boolean;
  /** True when the character has a language or a proficiency from another place, which the lists leave out. */
  leavesOut: boolean;
  onPick: (slot: OriginSlot, key: string) => void;
}) {
  const [picking, setPicking] = useState<string | null>(null);
  const tokens = useRef<HTMLDivElement>(null);
  // The slot whose list was open last: the list closes before its finalFocus runs.
  const opened = useRef<string | null>(null);
  const bonuses = slots.filter(({ kind }) => kind === "ability");
  const languages = slots.filter(({ kind }) => kind === "language");
  const profs = slots.filter(({ kind }) => kind !== "ability" && kind !== "language");

  const token = (slot: OriginSlot) => {
    const { race, now } = slot;
    const id = slotId(slot);
    const kind = slot.kind === "language" ? "language" : "proficiency";
    const moved = now !== race;
    return (
      <span key={id} data-origin-slot={id} className="contents">
        <Token
          label={now.name}
          onOpen={() => {
            opened.current = id;
            setPicking(id);
          }}
          openName={moved ? `Change ${kind} ${now.name}, in place of ${race.name}` : `Change ${kind} ${now.name}`}
          openHint="Change"
          marked={moved}
          onRemove={moved ? () => onPick(slot, race.key) : undefined}
          removeName={`Put back ${race.name}`}
        />
      </span>
    );
  };

  const target = slots.find((slot) => slotId(slot) === picking);
  const items: ListItem<string>[] = [...(target?.options ?? [])]
    .filter((option) => option.key !== target?.now.key)
    .sort(byGroupAndName)
    .map((option) => {
      const group = groupOf(option);
      return {
        value: option.key,
        label: option.name,
        ...(group !== undefined && { group }),
        ...(option.key === target?.race.key && { example: `${raceName} gives this` }),
      };
    });

  return (
    <div ref={tokens} className="space-y-4">
      <Section legend="Ability bonuses">
        {bonuses.length === 0 && !isFixed && <Help>{raceName} gives no ability score increase.</Help>}
        {isFixed && <Help>{raceName} gives a bonus to each of the six abilities. Two bonuses cannot go on one ability, so there is nothing to move.</Help>}
        {bonuses.length > 0 && (
          <div className="grid gap-2">
            {bonuses.map((slot) => (
              <Bonus key={slotId(slot)} raceName={raceName} slot={slot} onPick={(key) => onPick(slot, key)} />
            ))}
          </div>
        )}
      </Section>
      <Section legend="Languages">
        {languages.length === 0 ? <Help>{raceName} gives no language. There is nothing to swap.</Help> : <Tokens>{languages.map(token)}</Tokens>}
      </Section>
      <Section legend="Proficiencies">
        {profs.length === 0 ? (
          <Help>{raceName} gives no skill, tool or weapon proficiency. There is nothing to swap.</Help>
        ) : (
          <>
            <Tokens>{profs.map(token)}</Tokens>
            <p className="mt-[6px] text-[14.5px] text-ink-muted">
              A skill becomes another skill, and a tool another tool. A weapon becomes another weapon or a tool.
            </p>
          </>
        )}
      </Section>
      {leavesOut && languages.length + profs.length > 0 && (
        <p className="text-[14.5px] text-ink-muted">The lists leave out what the character has from its class, its background and its other picks.</p>
      )}
      <ListModal
        open={target !== undefined}
        onOpenChange={(next) => {
          if (!next) setPicking(null);
        }}
        title={target === undefined ? "" : `Replace ${target.race.name} with`}
        items={items}
        search={items.length > SEARCH_FROM}
        mark="Choose"
        onPick={(key) => target && onPick(target, key)}
        finalFocus={() => tokens.current?.querySelector<HTMLElement>(`[data-origin-slot="${opened.current}"] .ui-token-open`) ?? null}
      />
    </div>
  );
}

/** One ability bonus: its amount, a select of the abilities that no other bonus holds, and where the race puts it. */
function Bonus({ raceName, slot, onPick }: { raceName: string; slot: OriginSlot; onPick: (key: string) => void }) {
  const { race, now, options } = slot;
  const amount = `+${slot.amount ?? 0}`;
  // The options in the order of the sheet.
  const inOrder = [...options].sort((a, b) => ABILITIES.indexOf(a.value as Ability) - ABILITIES.indexOf(b.value as Ability));
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span className="w-8 font-semibold">{amount}</span>
      <Select
        aria-label={`${amount} bonus, ${raceName} gives ${race.name}`}
        value={now.key}
        options={inOrder.map((o) => [o.key, o.name] as const)}
        onValueChange={onPick}
      />
      {now !== race ? (
        <>
          <span className="text-ink-muted">moved from {race.name}</span>
          <Button variant="link" aria-label={`Put back ${amount} on ${race.name}`} onClick={() => onPick(race.key)}>
            Put back
          </Button>
        </>
      ) : (
        <span className="text-ink-muted">
          {raceName} gives {race.name}
        </span>
      )}
    </div>
  );
}

/** The open dialog: a number that mounts a new dialog at each open, and what it opens with. */
interface Session {
  id: number;
  open: boolean;
  race: string | null;
  character: Entity2014;
}

export interface CustomOriginParts {
  /** The fixed last row of the race list, with its detail and the button that opens the dialog (MainPick). */
  row: MainPickRow;
  /** The button of the block of a race with a swap, "Edit custom origin", and the name of that race (MainPick). */
  guided: GuidedEdit;
  /** The dialog. */
  dialog: ReactNode;
}

/**
 * The parts of Custom Origin for the race selection, or null for another selection. "Start a custom origin" in the panel
 * of the row opens the dialog with no base race. Edit custom origin opens it on the race of the character, with its
 * swaps. Save gives the focus to the Edit custom origin button of the block.
 */
export function useCustomOrigin(selection: BuilderSelection): CustomOriginParts | null {
  const content = useBuilderContent();
  const character = useBuilderCharacterStore();
  const custom = useBuilderCharacter((state) => state.custom);
  const { built } = useBuilderEvaluation();
  const [session, setSession] = useState<Session | null>(null);
  const [saves, setSaves] = useState(0);
  // The key of the block's button that gets the focus when the dialog closes; null for the button of the row.
  const focusKey = useRef<string | null>(null);
  // The names of the picks of the character as the dialog opened, also after Save changed the selection.
  const nameOf = useMemo(() => (path: string[]) => pickName(selection, path), [selection]);
  const { actualPath } = selection;
  if (actualPath.length !== 1 || actualPath[0] !== "race" || built === null) return null;

  const { homebrew } = content;
  const isCustomOrigin = hasCustomOrigin(built);
  const bases = selection.options.flatMap(({ key, name, selected }) =>
    !isCustomCopy(homebrew, custom, RACE_TYPE, key) || (selected && isCustomOrigin) ? [{ key, name }] : [],
  );

  function start(race: string | null) {
    const { entity } = character.getState();
    if (entity === null) return;
    focusKey.current = race;
    setSession((last) => ({ id: (last?.id ?? 0) + 1, open: true, race, character: entity }));
  }

  function save(entity: Entity2014, race: string) {
    if (session === null) return;
    character.getState().update(() => entity);
    setSaves((n) => n + 1);
    focusKey.current = race;
    setSession({ ...session, open: false });
  }

  // The button of the row: the one in the modal of a narrow part, or else the one in the panel.
  const finalFocus = () =>
    focusKey.current === null
      ? (document.querySelector<HTMLElement>('[data-custom-origin="modal"]') ?? document.querySelector<HTMLElement>('[data-custom-origin="panel"]'))
      : document.querySelector<HTMLElement>(`[data-customize="${CSS.escape(focusKey.current)}"]`);

  const startButton = (place: ListPanelPlace) => (
    <Button variant="solid" data-custom-origin={place} aria-haspopup="dialog" onClick={() => start(null)}>
      Start a custom origin
    </Button>
  );

  const row: MainPickRow = {
    label: "Custom Origin",
    icon: "plus",
    detail: (place) => (
      <OptionDetailView name="Custom Origin" detail={ROW_DETAIL} place={place}>
        <p className="text-[16px]">A custom origin is not saved to your homebrew content.</p>
      </OptionDetailView>
    ),
    action: startButton,
  };

  return {
    row,
    guided: {
      label: "Edit custom origin",
      owns: (key) => isCustomOrigin && selection.selected.includes(key),
      title: (name) => raceTitle(name, built),
      open: start,
      saves,
    },
    dialog: session && (
      <CustomOriginDialog
        key={session.id}
        open={session.open}
        character={session.character}
        content={content}
        initialRace={session.race}
        bases={bases}
        nameOf={nameOf}
        onSave={save}
        onClose={() => setSession({ ...session, open: false })}
        finalFocus={finalFocus}
      />
    ),
  };
}
