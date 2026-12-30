// PROTOTYPE (ORC-639), throwaway: the real character sheet and the real Spells panel, with the doors of the new popup in them.
import { Button } from "@orc-alchemy/ui";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CharacterSheet } from "../../src/components/CharacterSheet.tsx";
import { SpellsPanel } from "../../src/components/SpellsPanel.tsx";
import { type CastAction, castChange, castChoices, slotCostChange } from "../../src/engine/cast.ts";
import { conditionsChange } from "../../src/engine/conditions.ts";
import { EngineGate } from "../../src/engine/EngineGate.tsx";
import type { ConditionKey, StoredPlay } from "../../src/engine/engine-2014.ts";
import { hitDiceChange } from "../../src/engine/hit-dice.ts";
import { hitPointsChange } from "../../src/engine/hit-points.ts";
import { applyPlay, deathSavesChange, inspirationChange, type PlayAction, slotsChange, usesChange } from "../../src/engine/play-change.ts";
import { type Sheet, type SheetFeature, sheetOf } from "../../src/engine/sheet.ts";
import type { SheetPlay } from "../../src/engine/sheet-play.ts";
import { ordinal } from "../../src/engine/sheet-text.ts";
import type { SlotGroup } from "../../src/engine/spells.ts";
import { sheetWithItems } from "../../src/items/sheet-items.ts";
import { useSpellLookup } from "../../src/state/character.ts";
import type { VariantState } from "../kit/types.ts";
import { FormPopup, type Frame, type SlotChoice, type Transformed } from "./FormPopup.tsx";
import { CIRCLE_NAME, type Door, type DoorId, spellDoor, wildShape } from "./forms.ts";
import { inventoryFor, personOf, playedOf, type Who } from "./people.ts";
import type { Look } from "./StatBlock.tsx";
import { StartWith, useStart } from "./start.tsx";

export type WayIn = "button" | "name" | "row";

export interface StageProps {
  who: Who;
  wayIn?: WayIn;
  frame?: Frame;
  look?: Look;
  circle?: boolean;
  slotChoice?: SlotChoice;
  /** The way that the popup opens with, or null for the sheet with the popup closed. */
  start?: DoorId | null;
  /** The popup of "Transformed by a spell". */
  bySpell?: boolean;
  /** The Spells panel opens at this spell. */
  spell?: string;
  /** "Change form" of a spell that is on: it spends nothing. */
  changing?: boolean;
  /** The part of the sheet that the page scrolls to. */
  show?: string;
  /** Cloak of the Bat: transform at once, or with the popup. */
  cloak?: "once" | "popup";
  /** The start values of the state of the variant. */
  begin?: VariantState;
}

const WILD_SHAPE = "resource/druid/wild-shape";
const NOTHING = () => {};
const SELF: Record<string, DoorId> = {
  polymorph: "polymorph",
  "true-polymorph": "true-polymorph",
  "animal-shapes": "animal-shapes",
  shapechange: "shapechange",
};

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

const bubbleOf = (title: string) =>
  [...document.querySelectorAll<HTMLElement>(".ui-use-bubble-title")].find((e) => e.textContent === title && e.closest(".ui-use-bubble-grid")) ?? null;

/** The two features of the invented circle, with costs, as an imported circle has them. */
const CIRCLE_FEATURES: SheetFeature[] = [
  ["Quick Turn", "bonus action", 1, "You can use Wild Shape as a bonus action."],
  ["Shape of the Storm", "action", 2, "You can expend two uses of Wild Shape at the same time to take the form of an air elemental or a water elemental."],
].map(([name, type, amount, text]) => ({
  id: `subclass/weathervane/${String(name).toLowerCase().replace(/ /g, "-")}`,
  source: { kind: "class", key: "druid" },
  level: amount === 1 ? 2 : 10,
  type,
  group: { kind: "resource", id: WILD_SHAPE, key: "wild-shape", name: "Wild Shape" },
  cost: { kind: "fixed", amount },
  name,
  text,
})) as unknown as SheetFeature[];

function withCircle(sheet: Sheet): Sheet {
  const add = (features: Sheet["features"]): Sheet["features"] => ({
    ...features,
    actions: [...features.actions, CIRCLE_FEATURES[1]],
    bonusActions: [...features.bonusActions, CIRCLE_FEATURES[0]],
  });
  return {
    ...sheet,
    classes: sheet.classes.map((c) => ({ ...c, subclass: CIRCLE_NAME })),
    features: add(sheet.features),
    resources: sheet.resources && { ...sheet.resources, features: add(sheet.resources.features) },
  };
}

export const Stage = (props: StageProps) => (
  <EngineGate>
    <StartWith values={props.begin ?? {}}>
      <Loaded {...props} />
    </StartWith>
  </EngineGate>
);

type Toast = { text: string; key: number; undo?: { play: StoredPlay; text: string } };

// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: throwaway prototype
function Loaded({
  who,
  wayIn = "button",
  frame = "foot",
  look = "boxes",
  circle = false,
  slotChoice = "split",
  start = null,
  bySpell = false,
  spell,
  changing = false,
  show,
  cloak,
}: StageProps) {
  const person = personOf(who);
  const [stored, setStored] = useStart<Partial<StoredPlay> | null>("play", null);
  const [doorId, setDoorId] = useStart<DoorId | null>("door", start);
  const [byOther, setByOther] = useStart("by-other", bySpell);
  const [change, setChange] = useStart("changing", changing);
  const [open, setOpen] = useStart("open", start !== null);
  const [spells, setSpells] = useStart("spells", spell !== undefined);
  const [toast, setToast] = useStart<Toast>("toast", { text: "", key: 0 });
  const [closed, setClosed] = useStart<string[]>("closed", []);
  // The use of the cloak that Transform spends.
  const [cloakCost, setCloakCost] = useStart<{ id: string; spent: number } | null>("cloak-cost", null);
  // What the popup starts with.
  const [seen] = useStart<string[]>("seen", []);
  const [, setCheck] = useStart("check", false);
  const [, setSel] = useStart<string | null>("sel", null);
  const [, setText] = useStart("text", "");
  const [, setMoves] = useStart<string[]>("moves", []);
  const [, setType] = useStart<string | null>("type", null);
  const [, setWorn] = useStart<string[]>("worn", []);
  const [, setFlipped] = useStart<string[]>("flipped", []);
  const [, setView] = useStart<"list" | "form">("view", "list");

  const played = useMemo(() => playedOf(who, stored), [who, stored]);
  const sheet = useMemo(() => {
    const plain = sheetWithItems(sheetOf(played), inventoryFor(played));
    const menu = [...plain.conditionMenu, { condition: "transformed" as ConditionKey, name: "Transformed by a spell", note: "" }];
    return { ...(circle ? withCircle(plain) : plain), conditionMenu: menu };
  }, [played, circle]);

  const say = (text: string, undo?: Toast["undo"]) => setToast((last) => ({ text, key: last.key + 1, undo }));
  const apply = (action: PlayAction, status = true) => {
    const { play, status: text } = applyPlay(played, undefined, action);
    setStored(play);
    if (status) say(text);
    return play;
  };

  const openDoor = (id: DoorId, more: { byOther?: boolean; sel?: string } = {}) => {
    setDoorId(id);
    setByOther(more.byOther ?? false);
    setChange(false);
    setWorn([]);
    setText("");
    setMoves([]);
    setType(null);
    setFlipped([]);
    setView(more.sel ? "form" : "list");
    if (more.sel) setSel(more.sel);
    const own = id === "wild-shape" || id === "shapechange";
    // The first time, the seen list is empty, so the popup opens with the checkboxes.
    setCheck(own && seen.length === 0 && !more.sel);
    setOpen(true);
  };

  // The uses of Wild Shape.
  const resource = sheet.resources?.resources.find((r) => r.id === WILD_SHAPE);
  const spentUses = sheet.resources?.spent[resource?.count.id ?? ""] ?? 0;
  const max = typeof resource?.count.amount === "number" ? resource.count.amount : null;

  // The cast of the spell on yourself.
  const lookup = useSpellLookup();
  const spellKey = doorId && doorId !== "wild-shape" && doorId !== "cloak" ? doorId : null;
  const known = sheet.spellcasting?.byLevel.flatMap((group) => group.spells.map((s) => ({ ...s, level: group.level }))).find((s) => s.key === spellKey);
  const record = spellKey ? lookup(spellKey)?.record : undefined;
  const castAction = (group: SlotGroup): CastAction => ({
    kind: "slot",
    key: spellKey ?? "",
    name: door?.title ?? "",
    level: known?.level ?? 0,
    group,
    concentration: true,
  });
  const door: Door | null = doorId === null ? null : doorId === "wild-shape" ? wildShape(person.level) : spellDoor(doorId, person.level);

  const onTransform = ({ form, uses, group }: Transformed) => {
    const before = played.play;
    const undo = { play: before, text: `${door?.title} undone.` };
    setOpen(false);
    setSpells(false);
    const head = `Transformed: ${form.name}.`;
    if (doorId === "wild-shape" && resource) {
      if (max === null) return say(head, undo);
      apply(usesChange(resource.count.id, spentUses + uses), false);
      return say(`${head} Wild Shape −${uses} (${max - spentUses - uses} left).`, undo);
    }
    if (doorId === "cloak" && cloakCost) {
      apply(usesChange(cloakCost.id, cloakCost.spent), false);
      return say(`${head} Cloak of the Bat: 1 use spent, 0 left.`, undo);
    }
    if (change || byOther || !known || group === null) return say(head, undo);
    const { play, status } = applyPlay(played, undefined, castChange(castAction(group)));
    setStored(play);
    // "Cast Polymorph. 4th-level slots −1 (2 left)." The popup says "Transformed" in place of "Cast".
    say(`${head} ${status.replace(/^Cast [^.]*\. /, "")}`, undo);
  };

  const play: SheetPlay = {
    status: toast.text,
    statusKey: toast.key,
    onUndo:
      toast.undo &&
      (() => {
        setStored(toast.undo!.play);
        say(toast.undo!.text);
      }),
    onRefusal: say,
    onHitPoints: (action) => void apply(hitPointsChange(action)),
    onHitDice: (action) => void apply(hitDiceChange(action)),
    onDeathSaves: (saves) => void apply(deathSavesChange(saves)),
    onUses: (id, spent) => void apply(usesChange(id, spent)),
    onCost: (cost) => {
      if ("slot" in cost) return void apply(slotCostChange(cost));
      if (cost.status.startsWith("Quick Turn")) return openDoor("wild-shape");
      if (cost.status.startsWith("Shape of the Storm")) return openDoor("wild-shape", { sel: "air-elemental" });
      if (cloak && cost.status.includes("Polymorph")) {
        if (cloak === "popup") {
          if (cost.spent !== null) setCloakCost({ id: cost.id, spent: cost.spent });
          return openDoor("cloak", { sel: "bat" });
        }
        const before = played.play;
        if (cost.spent !== null) apply(usesChange(cost.id, cost.spent), false);
        return say(`Transformed: Bat. ${cost.status.replace("Polymorph: ", "")}`, { play: before, text: "Cloak of the Bat undone." });
      }
      if (cost.spent !== null) apply(usesChange(cost.id, cost.spent), false);
      say(cost.status);
    },
    onConditions: (action) => {
      if (action.kind === "add" && (action.condition as string) === "transformed") return openDoor("polymorph", { byOther: true });
      apply(conditionsChange(action));
    },
    onInspiration: (on) => void apply(inspirationChange(on)),
    onDismissNote: NOTHING,
    closed,
    onClosed: (ids) => setClosed([...ids]),
  };

  // The doors in the parts of the app.
  const side = useElement(() => bubbleOf("Wild Shape")?.closest(".ui-use-bubble-grid")?.querySelector<HTMLElement>(".ui-use-bubble-side") ?? null);
  const name = useElement(() => bubbleOf("Wild Shape"));
  const castRow = useElement(() => document.querySelector<HTMLElement>("[data-cast-control] > div"));
  const castName = useElement(() => document.querySelector<HTMLElement>("[data-pane=spell] h3"))?.textContent ?? "";
  const [, setSpellTick] = useState(0);
  // The heading keeps its element when another spell is selected, so the page reads its text again.
  useEffect(() => {
    const observer = new MutationObserver(() => setSpellTick((n) => n + 1));
    if (castRow) observer.observe(castRow.closest("[data-pane=spell]") ?? castRow, { characterData: true, subtree: true });
    return () => observer.disconnect();
  }, [castRow]);
  useEffect(() => {
    if (wayIn !== "name" || !name) return;
    const click = () => openDoor("wild-shape");
    name.classList.add("ws-name-link");
    name.addEventListener("click", click);
    return () => {
      name.classList.remove("ws-name-link");
      name.removeEventListener("click", click);
    };
  });
  // The page starts at the part of the sheet that the variant is about.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only at the start
  useEffect(() => {
    if (!show) return;
    const tab = (text: string) => [...document.querySelectorAll<HTMLElement>("[role=tab]")].find((e) => e.textContent?.trim() === text);
    setTimeout(() => {
      // On a phone the sheet has tabs of its own.
      tab("Features")?.click();
      setTimeout(() => {
        if (cloak) tab("Items")?.click();
        setTimeout(
          () =>
            (
              [...(document.querySelector("article") ?? document).querySelectorAll("h3, h4, span, button")].find((e) => e.textContent?.trim() === show) ?? null
            )?.scrollIntoView({ block: "center" }),
          60,
        );
      }, 60);
    }, 60);
  }, []);

  const selfDoor = Object.entries(SELF).find(([key]) => lookup(key)?.record?.name === castName)?.[1];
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
          setFlipped([]);
        },
      }
    : undefined;
  const choices = known ? castChoices(known, record, sheet.concentration) : null;
  const markName = sheet.concentration ? (lookup(sheet.concentration)?.record?.name ?? sheet.concentration) : "";
  const equipped = sheet.equipment
    ? [...sheet.equipment.armor, ...sheet.equipment.weapons, ...sheet.equipment.magicItems].filter((i) => i.equipped).map((i) => i.name)
    : [];

  return (
    <div className="mx-auto max-w-[992px] px-4 py-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <Button icon="left">Back to List</Button>
        <span className="flex flex-wrap items-center gap-3">
          <span className="text-[15px] text-ink-muted">Saved</span>
          {wayIn === "row" && (
            <Button icon="sparkles" onClick={() => openDoor("wild-shape")}>
              Wild Shape
            </Button>
          )}
          <Button icon="moon">Rest</Button>
          <Button icon="up">Level up</Button>
          <Button icon="pencil">Edit</Button>
          <Button icon="download">Export</Button>
        </span>
      </div>
      <CharacterSheet sheet={sheet} play={play} onSpendSlots={(group, spent) => void apply(slotsChange(group, spent))} onOpenSpells={() => setSpells(true)} />
      {side &&
        wayIn === "button" &&
        createPortal(
          <Button size="small" className="mt-1" onClick={() => openDoor("wild-shape")}>
            Transform…
          </Button>,
          side,
        )}
      {sheet.spellcasting && (
        <SpellsPanel
          open={spells}
          onOpenChange={setSpells}
          spellcasting={sheet.spellcasting}
          classes={sheet.classes}
          at={spell ? sheet.spellcasting.byLevel.flatMap((g) => g.spells).find((s) => s.key === spell) : undefined}
          onSpendSlots={(group, spent) => void apply(slotsChange(group, spent))}
          onPrepare={NOTHING}
          concentration={sheet.concentration}
          onCast={(action) => (action.key === "shapechange" ? openDoor("shapechange") : void apply(castChange(action)))}
        />
      )}
      {spells &&
        castRow &&
        selfDoor &&
        selfDoor !== "shapechange" &&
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
          frame={frame}
          look={look}
          circle={circle}
          uses={doorId === "wild-shape" ? (max === null ? null : { left: max - spentUses, max }) : undefined}
          cast={
            !byOther && !change && choices?.kind === "slots"
              ? { choices, action: castAction, concentration: sheet.concentration, concentrationName: markName, choice: slotChoice }
              : undefined
          }
          free={
            change
              ? `${door.title} is on. A new form spends nothing.`
              : byOther
                ? "This spends none of your spell slots."
                : doorId === "cloak"
                  ? "Spends Cloak of the Bat (1 of 1 left)."
                  : undefined
          }
          atZero={sheet.currentHitPoints === 0}
          equipped={equipped}
          which={which}
          title={byOther ? "Transformed by a spell" : undefined}
          line={
            byOther
              ? `${person.className} ${person.level}`
              : doorId === "wild-shape" || doorId === "cloak"
                ? undefined
                : `${ordinal(known?.level ?? 0)}-level spell, on yourself`
          }
          onTransform={onTransform}
        />
      )}
    </div>
  );
}
