// PROTOTYPE (ORC-639), throwaway: the stat block of a creature in three looks.
import { FramedBox, Label, SectionRule } from "@orc-alchemy/ui";
import type { ReactNode } from "react";
import { Fact } from "../../src/components/SpellView.tsx";
import { ABILITIES, ABILITY_WORD, diceText, type Entry, entryName, factLines, type Monster, modifier, signed } from "./monsters.ts";

export type Look = "boxes" | "lines" | "grid";

const paragraphs = (text: string) => text.split("\n").filter((line) => line.trim() !== "");

/** "Bite. Melee Weapon Attack: +4 to hit…": the name runs in, and the two fixed parts of an attack are in italics, as in the SRD. */
function RunIn({ entry }: { entry: Entry }) {
  const [first = "", ...rest] = paragraphs(entry.description);
  return (
    <div className="[text-wrap:pretty]">
      <p>
        <b className="font-semibold italic">{entryName(entry)}.</b> <AttackText text={first} />
      </p>
      {rest.map((line, i) => (
        <p key={i} className="mt-1">
          {line}
        </p>
      ))}
    </div>
  );
}

const ATTACK = /((?:Melee|Ranged|Melee or Ranged) (?:Weapon|Spell) Attack:|Hit:)/;
const AttackText = ({ text }: { text: string }) => <>{text.split(ATTACK).map((part, i) => (ATTACK.test(part) ? <i key={i}>{part}</i> : part))}</>;

function Entries({ entries, headings = false }: { entries: Entry[]; headings?: boolean }) {
  return (
    <div className={`flex flex-col ${headings ? "gap-3" : "gap-2"}`}>
      {entries.map((entry) =>
        headings ? (
          <div key={entry.name}>
            <h5 className="text-[17.5px] leading-[1.3] font-semibold">{entryName(entry)}</h5>
            {paragraphs(entry.description).map((line, i) => (
              <p key={i} className="[text-wrap:pretty]">
                <AttackText text={line} />
              </p>
            ))}
          </div>
        ) : (
          <RunIn key={entry.name} entry={entry} />
        ),
      )}
    </div>
  );
}

/** The parts with a heading: the actions and the reactions. The traits come first, with no heading, as in the SRD. */
function Texts({ m, headings, rule }: { m: Monster; headings?: boolean; rule: (title: string) => ReactNode }) {
  return (
    <div className="max-w-[62ch]">
      {m.traits?.length ? (
        <div className="mt-3.5">
          {headings ? (
            <>
              {rule("Traits")}
              <div className="mt-2.5">
                <Entries entries={m.traits} headings />
              </div>
            </>
          ) : (
            <Entries entries={m.traits} />
          )}
        </div>
      ) : null}
      {(
        [
          ["Actions", m.actions],
          ["Reactions", m.reactions],
        ] as const
      ).map(([title, entries]) =>
        entries?.length ? (
          <section key={title} className="mt-5">
            {rule(title)}
            <div className="mt-2.5">
              <Entries entries={entries} headings={headings} />
            </div>
          </section>
        ) : null,
      )}
      {m.description && (
        <div className="mt-5 border-t border-rule pt-3 text-ink-muted italic">
          {paragraphs(m.description).map((line, i) => (
            <p key={i} className={i ? "mt-[0.55em]" : undefined}>
              {line}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

const armor = (m: Monster) => m.armorClass;
const Small = ({ children }: { children: ReactNode }) => <span className="block font-sans text-[12px] leading-[1.35] text-ink-muted">{children}</span>;

/** The speed in lines: "40 ft.", "climb 30 ft.". */
const speeds = (m: Monster) => (m.speed ?? "").split(", ").filter(Boolean);

/** The first line of the facts: a bold label, then the value on the same line. */
const Line = ({ label, value }: { label: string; value: ReactNode }) => (
  <p>
    <b className="font-semibold">{label}</b> {value}
  </p>
);

/** Look 1: the boxes of the character sheet for the numbers of play, then lines. */
function Boxes({ m }: { m: Monster }) {
  const dice = m.hitPoints && diceText(m.hitPoints);
  const [walk, ...others] = speeds(m);
  return (
    <>
      <div className="mt-3.5 grid grid-cols-3 gap-2 text-center max-[600px]:gap-1.5">
        {armor(m) !== undefined && (
          <FramedBox label="Armor Class" className="content-start gap-0.5 px-1.5 pt-2.5 pb-1">
            <span className="text-[24px] leading-[1.1] font-medium tabular-nums">{m.armorClass}</span>
            <Small>{m.armorNotes ?? "\u00a0"}</Small>
          </FramedBox>
        )}
        {m.hitPoints?.mean !== undefined && (
          <FramedBox label="Hit points" className="content-start gap-0.5 px-1.5 pt-2.5 pb-1">
            <span className="text-[24px] leading-[1.1] font-medium tabular-nums">{m.hitPoints.mean}</span>
            <Small>{dice || "\u00a0"}</Small>
          </FramedBox>
        )}
        {walk && (
          <FramedBox label="Speed" className="content-start gap-0.5 px-1.5 pt-2.5 pb-1">
            <span className="text-[24px] leading-[1.1] font-medium tabular-nums max-[600px]:text-[20px]">{walk}</span>
            <Small>{others.join(", ") || "\u00a0"}</Small>
          </FramedBox>
        )}
      </div>
      {m.abilities && (
        <dl className="mt-2 grid grid-cols-6 bg-panel py-2 text-center">
          {ABILITIES.map((a) => {
            const score = m.abilities?.[a];
            return score === undefined ? null : (
              <div key={a}>
                <dt>
                  <Label>{ABILITY_WORD[a]}</Label>
                </dt>
                <dd className="text-[19px] leading-[1.2] font-medium tabular-nums">
                  {signed(modifier(score))} <span className="font-sans text-[12px] font-normal text-ink-muted max-[600px]:block">{score}</span>
                </dd>
              </div>
            );
          })}
        </dl>
      )}
      <div className="mt-3.5 flex flex-col gap-1">
        {factLines(m).map(([label, value]) => (
          <Line key={label} label={label} value={value} />
        ))}
      </div>
      <Texts m={m} rule={(title) => <SectionRule level={4}>{title}</SectionRule>} />
    </>
  );
}

/** Look 2: the stat block as the SRD prints it, all in lines, with the six abilities in one row. */
function Lines({ m }: { m: Monster }) {
  const dice = m.hitPoints && diceText(m.hitPoints);
  return (
    <>
      <div className="mt-3 flex flex-col gap-1 border-t-[1.5px] border-ink pt-2.5">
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
                <dd className="tabular-nums max-[600px]:text-[15px]">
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
      <Texts m={m} rule={(title) => <h4 className="border-b border-ink text-[22px] leading-[1.25]">{title}</h4>} />
    </>
  );
}

/** Look 3: the fact grid of the spell view, and each trait and action with its name as a heading, as an entry of the Compendium. */
function Grid({ m }: { m: Monster }) {
  const dice = m.hitPoints && diceText(m.hitPoints);
  return (
    <>
      <dl className="my-3 grid grid-cols-6 gap-x-[18px] gap-y-2 border-y border-rule-strong py-2.5 max-[600px]:grid-cols-2 [&>div]:col-span-3 max-[600px]:[&>div]:col-span-1 [&>.third]:col-span-2 max-[600px]:[&>.third]:col-span-1">
        {m.armorClass !== undefined && (
          <div className="third">
            <Fact label="Armor Class">{`${m.armorClass}${m.armorNotes ? ` (${m.armorNotes})` : ""}`}</Fact>
          </div>
        )}
        {m.hitPoints?.mean !== undefined && (
          <div className="third">
            <Fact label="Hit points">{`${m.hitPoints.mean}${dice ? ` (${dice})` : ""}`}</Fact>
          </div>
        )}
        {m.speed && (
          <div className="third">
            <Fact label="Speed">{m.speed}</Fact>
          </div>
        )}
        {m.abilities && (
          <div className="!col-span-full grid grid-cols-6 gap-x-2 border-y border-rule py-2">
            {ABILITIES.map((a) => {
              const score = m.abilities?.[a];
              return score === undefined ? null : (
                <div key={a}>
                  <dt>
                    <Label>{ABILITY_WORD[a]}</Label>
                  </dt>
                  <dd className="tabular-nums">
                    {score} <span className="max-[600px]:block">({signed(modifier(score))})</span>
                  </dd>
                </div>
              );
            })}
          </div>
        )}
        {factLines(m).map(([label, value]) => (
          <div key={label} className={value.length > 38 ? "!col-span-full" : undefined}>
            <Fact label={label}>{value}</Fact>
          </div>
        ))}
      </dl>
      <Texts m={m} headings rule={(title) => <SectionRule level={4}>{title}</SectionRule>} />
    </>
  );
}

export function StatBlock({ m, look }: { m: Monster; look: Look }) {
  const Body = look === "lines" ? Lines : look === "grid" ? Grid : Boxes;
  return (
    <div data-stat-block className="text-[16px] leading-[1.45]">
      <Body m={m} />
    </div>
  );
}
