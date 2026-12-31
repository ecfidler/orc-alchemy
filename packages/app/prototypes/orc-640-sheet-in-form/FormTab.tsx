// PROTOTYPE (ORC-640), throwaway: the tab of the form, with its buttons, the items that it wears and the whole stat block.
import { Button, Checkbox, SlotCircles } from "@orc-alchemy/ui";
import type { ReactNode } from "react";
import {
  ABILITIES,
  ABILITY_WORD,
  diceText,
  type Entry,
  entryName,
  factLines,
  kindLine,
  type Monster,
  modifier,
  signed,
} from "../orc-639-wild-shape-popup/monsters.ts";
import { limitOf } from "./form-sheet.ts";
import { type FormView, useForm } from "./view.tsx";

const paragraphs = (text: string) => text.split("\n").filter((line) => line.trim() !== "");
const ATTACK = /((?:Melee|Ranged|Melee or Ranged) (?:Weapon|Spell) Attack:|Hit:)/;

/** The circles of an action or a trait with a limit. The Attacks box and the tab change the same count. */
export function LimitCircles({ entry }: { entry: Entry }) {
  const view = useForm();
  const count = limitOf(entry);
  if (!view || count === 0) return null;
  return (
    <span className="mx-1 inline-flex align-[-3px] [&_.ui-slot-circles]:[--circle-size:15px] [&_.ui-slot-circles]:[--circle-tap:24px]">
      <SlotCircles
        label={entryName(entry)}
        count={count}
        marked={view.form.spent[entry.name] ?? 0}
        mark="slash"
        color="info"
        valueText={(spent, all) => `${all - spent} of ${all} left`}
        onChange={(spent) => view.setSpent(entry.name, spent)}
      />
    </span>
  );
}

/** "Bite. Melee Weapon Attack: +4 to hit…": the name runs in, and the fixed parts of an attack are in italics. */
export function RunIn({ entry }: { entry: Entry }) {
  const [first = "", ...rest] = paragraphs(entry.description);
  return (
    <div className="[text-wrap:pretty]">
      <p>
        <b className="font-semibold italic">
          {entryName(entry)}
          {limitOf(entry) > 0 ? <LimitCircles entry={entry} /> : "."}
        </b>{" "}
        {first.split(ATTACK).map((part, i) => (ATTACK.test(part) ? <i key={i}>{part}</i> : part))}
      </p>
      {rest.map((line, i) => (
        <p key={i} className="mt-1">
          {line}
        </p>
      ))}
    </div>
  );
}

const Line = ({ label, value }: { label: string; value: ReactNode }) => (
  <p>
    <b className="font-semibold">{label}</b> {value}
  </p>
);

function StatBlock({ m }: { m: Monster }) {
  const dice = m.hitPoints && diceText(m.hitPoints);
  return (
    <div data-stat-block className="text-[15px] leading-[1.45]">
      <div className="flex flex-col gap-1 border-t-[1.5px] border-ink pt-2.5">
        {m.armorClass !== undefined && <Line label="Armor Class" value={`${m.armorClass}${m.armorNotes ? ` (${m.armorNotes})` : ""}`} />}
        {m.hitPoints?.mean !== undefined && <Line label="Hit points" value={`${m.hitPoints.mean}${dice ? ` (${dice})` : ""}`} />}
        {m.speed && <Line label="Speed" value={m.speed} />}
      </div>
      {m.abilities && (
        <dl className="mt-2.5 grid grid-cols-6 border-y-[1.5px] border-ink py-2 text-center">
          {ABILITIES.map((a) => {
            const score = m.abilities?.[a];
            return score === undefined ? null : (
              <div key={a}>
                <dt className="font-semibold uppercase">{ABILITY_WORD[a]}</dt>
                <dd className="tabular-nums max-[600px]:text-[14px]">
                  {score} ({signed(modifier(score))})
                </dd>
              </div>
            );
          })}
        </dl>
      )}
      <div className="mt-2.5 flex flex-col gap-1 border-b-[1.5px] border-ink pb-2.5">
        {factLines(m).map(([label, value]) => (
          <Line key={label} label={label} value={value} />
        ))}
      </div>
      <div className="max-w-[62ch]">
        {m.traits?.length ? (
          <div className="mt-3 grid gap-2">
            {m.traits.map((entry) => (
              <RunIn key={entry.name} entry={entry} />
            ))}
          </div>
        ) : null}
        {(
          [
            ["Actions", m.actions],
            ["Reactions", m.reactions],
          ] as const
        ).map(([title, entries]) =>
          entries?.length ? (
            <section key={title} className="mt-4">
              <h4 className="border-b border-ink text-[20px] leading-[1.25]">{title}</h4>
              <div className="mt-2 grid gap-2">
                {entries.map((entry) => (
                  <RunIn key={entry.name} entry={entry} />
                ))}
              </div>
            </section>
          ) : null,
        )}
        {m.description && <p className="mt-4 border-t border-rule pt-2.5 text-ink-muted italic">{m.description}</p>}
      </div>
    </div>
  );
}

function Items({ view }: { view: FormView }) {
  if (!view.keeps) return <p className="font-sans text-[13px] text-ink-muted">Your items merge into this form and have no effect until you turn back.</p>;
  if (view.equipped.length === 0) return null;
  const { worn } = view.form;
  return (
    <div className="grid gap-1.5 font-sans">
      <b className="text-[13.5px] font-semibold">Items the form wears</b>
      <div className="flex flex-wrap gap-x-5 gap-y-1 text-[13.5px]">
        {view.equipped.map((name) => (
          <Checkbox
            key={name}
            label={name}
            checked={worn.includes(name)}
            className="gap-2 max-[719px]:min-h-10"
            onCheckedChange={(on) => view.setWorn(on ? [...worn, name] : worn.filter((n) => n !== name))}
          />
        ))}
      </div>
      <p className="text-[12.5px] leading-[1.45] text-ink-muted [text-wrap:pretty]">
        Checked items work as usual. The rest merge into the form and have no effect until you turn back. Ask your DM for approval.
      </p>
    </div>
  );
}

export function FormTab() {
  const view = useForm();
  if (!view) return null;
  const { monster } = view;
  const button = "max-[719px]:min-h-10";
  return (
    <div data-form-tab="" className="grid gap-3">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div>
          <h3 className="text-[24px] leading-[1.15] font-semibold">{monster.name}</h3>
          <p className="text-[15px] italic">{kindLine(monster)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {view.changeForm && (
            <Button className={button} onClick={view.changeForm}>
              Change form
            </Button>
          )}
          <Button className={button} onClick={view.turnBack}>
            Turn back
          </Button>
        </div>
      </div>
      {view.keepForm && (
        <div className="grid justify-items-start gap-1">
          <Button className={button} onClick={view.keepForm}>
            Keep the form without concentration
          </Button>
          <p className="font-sans text-[12.5px] leading-[1.45] text-ink-muted">
            For a True Polymorph that you concentrated on for the full hour. The form then lasts until it is dispelled.
          </p>
        </div>
      )}
      <Items view={view} />
      <StatBlock m={monster} />
      <p className="font-sans text-[13px]">
        {/* biome-ignore lint/a11y/useValidAnchor: the entry of a monster does not exist yet */}
        <a href="#compendium" className="underline underline-offset-2" onClick={(event) => event.preventDefault()}>
          Open in the Compendium
        </a>
      </p>
    </div>
  );
}
