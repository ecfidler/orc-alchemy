// PROTOTYPE (ORC-640), throwaway: the real sheet with the life of a form on it: Transform, damage, Turn back and Undo.
import { Button } from "@orc-alchemy/ui";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { type CastAction, castChange, castChoices, slotCostChange } from "../../src/engine/cast.ts";
import { conditionsChange } from "../../src/engine/conditions.ts";
import { EngineGate } from "../../src/engine/EngineGate.tsx";
import type { ConditionKey, StoredPlay } from "../../src/engine/engine-2014.ts";
import { type HitDiceAction, hitDiceChange } from "../../src/engine/hit-dice.ts";
import { type HitPointAction, hitPointsChange } from "../../src/engine/hit-points.ts";
import type { Organization } from "../../src/engine/organization.ts";
import type { AcPick } from "../../src/engine/play.ts";
import { applyPlay, deathSavesChange, inspirationChange, type PlayAction, slotsChange, usesChange } from "../../src/engine/play-change.ts";
import { type RestAction, restChange } from "../../src/engine/rest.ts";
import { sheetOf } from "../../src/engine/sheet.ts";
import type { SheetPlay } from "../../src/engine/sheet-play.ts";
import { ordinal } from "../../src/engine/sheet-text.ts";
import type { SlotGroup } from "../../src/engine/spells.ts";
import { sheetWithItems } from "../../src/items/sheet-items.ts";
import { useSpellLookup } from "../../src/state/character.ts";
import type { VariantState } from "../kit/types.ts";
import { FormPopup, type Transformed } from "../orc-639-wild-shape-popup/FormPopup.tsx";
import { type Door, type DoorId, spellDoor, wildShape } from "../orc-639-wild-shape-popup/forms.ts";
import { monsterOf } from "../orc-639-wild-shape-popup/monsters.ts";
import { StartWith, useStart } from "../orc-639-wild-shape-popup/start.tsx";
import { type FormState, formMax, keepsFeatures, sheetInForm, TITLES } from "./form-sheet.ts";
import { inventoryFor, personOf, playedOf, type Who } from "./people.ts";
import { CharacterSheet } from "./sheet/CharacterSheet.tsx";
import { RestButton } from "./sheet/RestButton.tsx";
import { SpellsPanel } from "./sheet/SpellsPanel.tsx";
import { FormContext, type FormView, type Looks } from "./view.tsx";

export interface StageProps {
  who: Who;
  looks?: Partial<Looks>;
  /** The start values of the state of the variant. */
  begin?: VariantState;
  /** The part of the sheet that the page scrolls to. */
  show?: "features" | "attacks" | "spells";
}

const WILD_SHAPE = "resource/druid/wild-shape";
const NOTHING = () => {};
/** What the page recommends for each question. */
const PICKED: Looks = { mark: "star", hp: "column", place: "token", tab: "full", cast: "row" };
const SELF: Record<string, DoorId> = { polymorph: "polymorph", "true-polymorph": "true-polymorph", "animal-shapes": "animal-shapes" };
const INCAPACITATED = new Set(["unconscious"]);

/** A form at its start. */
export const formOf = (key: string, source: DoorId, more: Partial<FormState> = {}): FormState => ({
  key,
  source,
  hp: monsterOf(key)?.hitPoints?.mean ?? 1,
  dice: 0,
  worn: [],
  spent: {},
  mark: null,
  ...more,
});

/** The element that `find` gives, also after the sheet draws it again. */
function useElement(find: () => HTMLElement | null): HTMLElement | null {
  const [element, setElement] = useState<HTMLElement | null>(null);
  const finder = useRef(find);
  finder.current = find;
  useEffect(() => {
    const look = () => setElement(finder.current());
    look();
    const observer = new MutationObserver(look);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);
  return element;
}

export const Stage = (props: StageProps) => (
  <EngineGate>
    <StartWith values={props.begin ?? {}}>
      <Loaded {...props} />
    </StartWith>
  </EngineGate>
);

/** What Undo puts back. */
type Before = { play: Partial<StoredPlay> | null; form: FormState | null; tab: string };
type Toast = { text: string; key: number; undo?: { before: Before; text: string } };
/** The note of a form that ended by itself. */
type Note = { text: string; before: Before; undone: string };

// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: throwaway prototype
function Loaded({ who, looks: some, show }: StageProps) {
  const looks = { ...PICKED, ...some };
  const person = personOf(who);
  const [stored, setStored] = useStart<Partial<StoredPlay> | null>("play", null);
  const [form, setForm] = useStart<FormState | null>("form", null);
  const [tab, setTab] = useStart<string>("tab", "all");
  const [lastTab, setLastTab] = useStart<string>("last-tab", "all");
  const [doorId, setDoorId] = useStart<DoorId | null>("door", null);
  const [byOther, setByOther] = useStart("by-other", false);
  const [change, setChange] = useStart("changing", false);
  const [open, setOpen] = useStart("open", false);
  const [spells, setSpells] = useStart("spells", false);
  const [spellAt, setSpellAt] = useStart<string | null>("spell-at", null);
  const [toast, setToast] = useStart<Toast>("toast", { text: "", key: 0 });
  const [note, setNote] = useStart<Note | null>("note", null);
  const [closed, setClosed] = useStart<string[]>("closed", []);
  const [organization, setOrganization] = useStart<Organization>("organization", {});
  const [seen] = useStart<string[]>("seen", []);
  const [, setCheck] = useStart("check", false);
  const [, setSel] = useStart<string | null>("sel", null);
  const [, setView] = useStart<"list" | "form">("view", "list");
  const [, setPopupWorn] = useStart<string[]>("worn", []);
  const [, setText] = useStart("text", "");
  const [, setFlipped] = useStart<string[]>("flipped", []);

  const played = useMemo(() => playedOf(who, stored), [who, stored]);
  const own = useMemo(() => {
    const plain = sheetWithItems(sheetOf(played), inventoryFor(played));
    return { ...plain, conditionMenu: [...plain.conditionMenu, { condition: "transformed" as ConditionKey, name: "Transformed by a spell", note: "" }] };
  }, [played]);
  const monster = form ? monsterOf(form.key) : undefined;
  const sheet = useMemo(() => (form && monster ? sheetInForm(own, monster, form) : own), [own, form, monster]);

  const now = (): Before => ({ play: stored, form, tab });
  const say = (text: string, undo?: Toast["undo"]) => setToast((last) => ({ text, key: last.key + 1, undo }));
  const back = ({ play, form: before, tab: at }: Before, text: string) => {
    setStored(play);
    setForm(before);
    setTab(at);
    setNote(null);
    say(text);
  };
  const apply = (action: PlayAction, status = true) => {
    const { play, status: text } = applyPlay(played, undefined, action);
    setStored(play);
    setNote(null);
    if (status) say(text);
    return text;
  };
  const leave = () => {
    setForm(null);
    setTab((at) => (at === "form" ? lastTab : at));
  };
  const enter = (next: FormState) => {
    setForm(next);
    setNote(null);
    if (tab !== "form") setLastTab(tab);
    setTab("form");
  };
  /** The form ends by itself: the note stays until its X or the next change. */
  const ended = (text: string, undone: string) => {
    const before = now();
    leave();
    say("");
    setNote({ text, before, undone });
  };

  const openDoor = (id: DoorId, more: { byOther?: boolean; change?: boolean } = {}) => {
    setDoorId(id);
    setByOther(more.byOther ?? false);
    setChange(more.change ?? false);
    setPopupWorn([]);
    setText("");
    setFlipped([]);
    setView("list");
    if (more.change && form) setSel(form.key);
    setCheck((id === "wild-shape" || id === "shapechange") && seen.length === 0);
    setOpen(true);
  };

  // The uses of Wild Shape.
  const resource = own.resources?.resources.find((r) => r.id === WILD_SHAPE);
  const spentUses = own.resources?.spent[resource?.count.id ?? ""] ?? 0;
  const max = typeof resource?.count.amount === "number" ? resource.count.amount : null;

  // The cast of the spell on yourself.
  const lookup = useSpellLookup();
  const spellKey = doorId && doorId !== "wild-shape" && doorId !== "cloak" ? doorId : null;
  const known = own.spellcasting?.byLevel.flatMap((group) => group.spells.map((s) => ({ ...s, level: group.level }))).find((s) => s.key === spellKey);
  const record = spellKey ? lookup(spellKey)?.record : undefined;
  const door: Door | null = doorId === null ? null : doorId === "wild-shape" ? wildShape(person.level) : spellDoor(doorId, person.level);
  const castAction = (group: SlotGroup): CastAction => ({
    kind: "slot",
    key: spellKey ?? "",
    name: door?.title ?? "",
    level: known?.level ?? 0,
    group,
    concentration: true,
  });

  const onTransform = ({ form: creature, uses, group, worn }: Transformed) => {
    if (!doorId) return;
    const undo = { before: now(), text: change ? "Change undone." : `${door?.title} undone.` };
    setOpen(false);
    setSpells(false);
    const head = `Transformed: ${creature.name}.`;
    const next = formOf(creature.key, doorId, { worn });
    if (change && form) {
      enter({ ...next, mark: form.mark });
      return say(head, undo);
    }
    if (doorId === "wild-shape" && resource) {
      enter(next);
      if (max === null) return say(head, undo);
      apply(usesChange(resource.count.id, spentUses + uses), false);
      return say(`${head} Wild Shape −${uses} (${max - spentUses - uses} left).`, undo);
    }
    if (byOther || !known || group === null) {
      enter(next);
      return say(head, undo);
    }
    const { play, status } = applyPlay(played, undefined, castChange(castAction(group)));
    setStored(play);
    enter({ ...next, mark: spellKey });
    say(`${head} ${status.replace(/^Cast [^.]*\. /, "")}`, undo);
  };

  const turnBack = () => {
    if (!monster || !form) return;
    const undo = { before: now(), text: `Transformed: ${monster.name}.` };
    leave();
    // Turn back ends the spell too.
    if (form.mark && own.concentration === form.mark) apply(conditionsChange({ kind: "end-concentration", name: TITLES[form.source] }), false);
    setNote(null);
    say(`Turned back from ${monster.name}.`, undo);
  };

  // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: throwaway prototype
  const onHitPoints = (action: HitPointAction) => {
    if (!form || !monster || action.kind === "set-temp" || action.kind === "remove-temp") return void apply(hitPointsChange(action));
    const all = formMax(monster, own.exhaustion);
    const amount = Math.max(0, Math.trunc(action.amount));
    const hp = Math.min(form.hp, all);
    setNote(null);
    if (action.kind === "heal") {
      setForm({ ...form, hp: Math.min(all, hp + amount) });
      return say(`${amount} healed.`);
    }
    if (action.kind === "set" && amount > 0) {
      setForm({ ...form, hp: Math.min(all, amount) });
      return say(`Hit points set to ${Math.min(all, amount)}.`);
    }
    const damage = action.kind === "set" ? hp : amount;
    if (damage === 0) return;
    // The temporary hit points go first, then those of the form, and the rest goes to the own hit points.
    const temp = Math.min(own.tempHitPoints, action.kind === "set" ? 0 : damage);
    const rest = damage - temp - hp;
    const fromTemp = temp > 0 ? ` (${temp} from the temporary hit points)` : "";
    if (rest < 0) {
      const { play, note: ask } = applyPlay(played, undefined, hitPointsChange({ kind: "damage", amount: temp }));
      void ask;
      if (temp > 0) setStored(play);
      setForm({ ...form, hp: hp - (damage - temp) });
      return say(`${damage} damage${fromTemp}.`);
    }
    const before = now();
    const { play } = applyPlay(played, undefined, hitPointsChange({ kind: "damage", amount: temp + rest }));
    const down = rest > 0 && rest >= (own.currentHitPoints ?? own.maxHitPoints);
    leave();
    setStored(form.mark && play.concentration === form.mark ? { ...play, concentration: null } : play);
    say("");
    setNote({
      text: `${damage} damage${fromTemp}. ${monster.name} at 0 hit points: turned back${rest > 0 ? `, and ${rest} damage to your normal hit points` : ""}.${down ? " 0 hit points: unconscious, make a death save." : ""}`,
      before,
      undone: `${damage} damage undone. Transformed: ${monster.name}.`,
    });
  };

  const onHitDice = (action: HitDiceAction) => {
    if (!form || !monster) return void apply(hitDiceChange(action));
    if (action.kind === "regain") {
      setForm({ ...form, dice: Math.max(0, form.dice - 1) });
      return say(`Hit die d${action.die} regained.`);
    }
    const con = Math.floor(((monster.abilities?.con ?? 10) - 10) / 2);
    const healed = Math.max(0, action.roll + con);
    setForm({ ...form, dice: form.dice + 1, hp: Math.min(formMax(monster, own.exhaustion), form.hp + healed) });
    say(`Hit die d${action.die}: ${action.roll} ${con < 0 ? "−" : "+"} ${Math.abs(con)} = ${healed} healed.`);
  };

  const play: SheetPlay = {
    status: toast.text,
    statusKey: toast.key,
    onUndo: toast.undo && (() => back(toast.undo!.before, toast.undo!.text)),
    // The note with Undo and an X, as after a new level.
    levelUpNote: note && { text: note.text, onUndo: () => back(note.before, note.undone), onDismiss: () => setNote(null) },
    onRefusal: say,
    onHitPoints,
    onHitDice,
    onDeathSaves: (saves) => void apply(deathSavesChange(saves)),
    onUses: (id, spent) => void apply(usesChange(id, spent)),
    onCost: (cost) => {
      if ("slot" in cost) return void apply(slotCostChange(cost));
      if (cost.spent !== null) apply(usesChange(cost.id, cost.spent), false);
      say(cost.status);
    },
    onConditions: (action) => {
      if (action.kind === "add" && (action.condition as string) === "transformed") return openDoor("polymorph", { byOther: true });
      if (form && monster && action.kind === "end-concentration" && form.mark && own.concentration === form.mark) {
        const text = apply(conditionsChange(action), false);
        return ended(`${text} Turned back from ${monster.name}.`, `Transformed: ${monster.name}.`);
      }
      if (form && monster && action.kind === "add" && INCAPACITATED.has(action.condition) && form.source === "wild-shape") {
        const text = apply(conditionsChange(action), false);
        return ended(`${text} Turned back from ${monster.name}.`, `${text.replace("added", "removed")} Transformed: ${monster.name}.`);
      }
      apply(conditionsChange(action));
    },
    onInspiration: (on) => void apply(inspirationChange(on)),
    onAcPick: form ? (ac: AcPick) => setForm({ ...form, ac }) : NOTHING,
    onDismissNote: NOTHING,
    closed,
    onClosed: (ids) => setClosed([...ids]),
    organization,
    onOrganization: setOrganization,
  };

  const onRest = (action: RestAction) => {
    const stay = (action as { stay?: boolean }).stay ?? false;
    if (form && monster && action.kind === "long" && !stay) leave();
    if (form && monster && action.kind === "long" && stay) setForm({ ...form, hp: formMax(monster, 0), dice: 0, spent: {} });
    if (form && monster && action.kind === "short") return say("The short rest with the Hit Dice of the form is not in this prototype.");
    apply(restChange(action));
  };

  // "Transform…" in the Wild Shape entry. In a form of Wild Shape it opens the popup too: a new use, a new form.
  const side = useElement(
    () =>
      [...document.querySelectorAll<HTMLElement>(".ui-use-bubble-title")]
        .find((e) => e.textContent === "Wild Shape" && e.closest(".ui-use-bubble-grid"))
        ?.closest(".ui-use-bubble-grid")
        ?.querySelector<HTMLElement>(".ui-use-bubble-side") ?? null,
  );
  const castRow = useElement(() => document.querySelector<HTMLElement>("[data-cast-control] > div"));
  const castName = useElement(() => document.querySelector<HTMLElement>("[data-pane=spell] h3"))?.textContent ?? "";
  const selfDoor = Object.entries(SELF).find(([key]) => lookup(key)?.record?.name === castName)?.[1];

  const showForm = () => {
    if (tab !== "form") setLastTab(tab);
    setTab("form");
    const flag = [...document.querySelectorAll<HTMLElement>("[role=tab]")].find((e) => e.textContent?.trim() === "Features");
    flag?.click();
    setTimeout(() => document.querySelector("[data-form-tab]")?.scrollIntoView({ block: "center" }), 80);
  };
  // The page starts at the part of the sheet that the variant is about.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only at the start
  useEffect(() => {
    if (!show) return;
    const flags = { features: "Features", attacks: "Stats", spells: "Spells" };
    setTimeout(() => {
      [...document.querySelectorAll<HTMLElement>("[role=tab]")].find((e) => e.textContent?.trim() === flags[show])?.click();
      const labels = { features: "Features & traits", attacks: "Attacks", spells: "Spellcasting" };
      setTimeout(() => {
        const box = [...document.querySelectorAll<HTMLElement>(".ui-framed-box")].find(
          (e) => [...e.querySelectorAll(".ui-label")].at(-1)?.textContent === labels[show],
        );
        const bar = document.querySelector("#proto-chrome")?.getBoundingClientRect().height ?? 0;
        if (box) window.scrollBy({ top: box.getBoundingClientRect().top - bar - 12 });
      }, 80);
    }, 80);
  }, []);

  const equipped = own.equipment
    ? [...own.equipment.armor, ...own.equipment.weapons, ...own.equipment.magicItems].filter((i) => i.equipped).map((i) => i.name)
    : [];
  const noCast = !form
    ? null
    : form.source === "shapechange" || (form.source === "wild-shape" && person.level >= 18)
      ? null
      : form.source === "wild-shape"
        ? "You cannot cast spells in Wild Shape before druid level 18."
        : "You cannot cast spells in this form.";
  const view: FormView | null =
    form && monster
      ? {
          looks,
          form,
          monster,
          title: TITLES[form.source],
          name: `${TITLES[form.source]} - ${monster.name}`,
          keeps: keepsFeatures(form.source),
          own,
          noCast,
          equipped,
          setWorn: (worn) => setForm({ ...form, worn }),
          setSpent: (name, spent) => setForm({ ...form, spent: { ...form.spent, [name]: spent } }),
          turnBack,
          changeForm: form.source === "shapechange" || form.source === "animal-shapes" ? () => openDoor(form.source, { change: true }) : undefined,
          keepForm:
            form.source === "true-polymorph" && form.mark && !form.kept
              ? () => {
                  const text = apply(conditionsChange({ kind: "end-concentration", name: "True Polymorph" }), false);
                  setForm({ ...form, kept: true, mark: null });
                  say(text);
                }
              : undefined,
          openTab: showForm,
          tabKey: 0,
        }
      : null;

  const which = byOther
    ? {
        value: doorId ?? "polymorph",
        options: [
          ["polymorph", "Polymorph"],
          ["true-polymorph", "True Polymorph"],
          ["animal-shapes", "Animal Shapes"],
        ] as const,
        onChange: (value: string) => {
          setDoorId(value as DoorId);
          setSel(null);
        },
      }
    : undefined;
  const choices = known ? castChoices(known, record, own.concentration) : null;
  const markName = own.concentration ? (lookup(own.concentration)?.record?.name ?? own.concentration) : "";

  return (
    <FormContext.Provider value={view}>
      <div className="mx-auto max-w-[992px] px-4 py-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <Button icon="left">Back to List</Button>
          <span className="flex flex-wrap items-center gap-3">
            <span className="text-[15px] text-ink-muted">Saved</span>
            {view && looks.place === "header" && <Button onClick={turnBack}>Turn back</Button>}
            <RestButton sheet={sheet} onRest={onRest} onRefusal={say} />
            <Button icon="up">Level up</Button>
            <Button icon="pencil">Edit</Button>
            <Button icon="download">Export</Button>
          </span>
        </div>
        <CharacterSheet
          sheet={sheet}
          play={play}
          onSpendSlots={(group, spent) => void apply(slotsChange(group, spent))}
          onOpenSpells={(at) => {
            setSpellAt(at?.key ?? null);
            setSpells(true);
          }}
        />
        {side &&
          createPortal(
            <Button size="small" className="mt-1" onClick={() => openDoor("wild-shape")}>
              Transform…
            </Button>,
            side,
          )}
        {own.spellcasting && (
          <SpellsPanel
            open={spells}
            onOpenChange={setSpells}
            spellcasting={own.spellcasting}
            classes={own.classes}
            at={spellAt ? own.spellcasting.byLevel.flatMap((g) => g.spells).find((s) => s.key === spellAt) : undefined}
            onSpendSlots={(group, spent) => void apply(slotsChange(group, spent))}
            onPrepare={NOTHING}
            concentration={own.concentration}
            onCast={(action) => (action.key === "shapechange" ? openDoor("shapechange") : void apply(castChange(action)))}
          />
        )}
        {spells &&
          castRow &&
          selfDoor &&
          !noCast &&
          createPortal(
            <Button className="ml-2" onClick={() => openDoor(selfDoor)}>
              {selfDoor === "animal-shapes" ? "Cast on yourself too" : "Cast on yourself"}
            </Button>,
            castRow,
          )}
        {door && (
          <FormPopup
            open={open}
            onOpenChange={setOpen}
            door={door}
            frame="foot"
            look="lines"
            circle={false}
            uses={doorId === "wild-shape" ? (max === null ? null : { left: max - spentUses, max }) : undefined}
            cast={
              !byOther && !change && choices?.kind === "slots"
                ? { choices, action: castAction, concentration: own.concentration, concentrationName: markName, choice: "split" }
                : undefined
            }
            free={
              change
                ? `${door.title} is on. You may change forms as an action with no additional cost.`
                : byOther
                  ? "This spends none of your spell slots."
                  : undefined
            }
            atZero={sheet.currentHitPoints === 0}
            equipped={equipped}
            which={which}
            title={byOther ? "Transformed by a spell" : undefined}
            line={
              byOther ? `${person.className} ${person.level}` : doorId === "wild-shape" ? undefined : `${ordinal(known?.level ?? 0)}-level spell, on yourself`
            }
            onTransform={onTransform}
          />
        )}
      </div>
    </FormContext.Provider>
  );
}
