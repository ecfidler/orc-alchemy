// The Attacks box of the character sheet (docs/design/theme.md, "Attacks"): the weapon rows, then the attack cantrips
// (ORC-497), the number of attacks, the rolls that are a critical hit (ORC-593) and the special attacks. In a form, the
// attacks of the creature are the first rows, and its other actions are under the table (ORC-662,
// docs/design/wild-shape.md "The attacks").
import { FramedBox } from "@orc-alchemy/ui";
import { Fragment, type ReactNode } from "react";
import { DrawText } from "../compendium/EntryText.tsx";
import type { FormAttack } from "../engine/form-play.ts";
import type { AttackDamage, CantripAttack, Sheet } from "../engine/sheet.ts";
import type { SheetPlay } from "../engine/sheet-play.ts";
import { beamsNote, bonusStr, criticalHitRolls, weaponNotes } from "../engine/sheet-text.ts";
import { damageType, damageWords } from "./DamageWords.tsx";
import { Features } from "./EntrySection.tsx";
import { limitCircles } from "./FormLimit.tsx";
import { SheetTape } from "./SheetTape.tsx";
import { StatBlockEntries, StatBlockText } from "./StatBlock.tsx";
import { abbr, DisadvantageMark, FieldList, Table, Tag, Td } from "./sheet-parts.tsx";

/** Keeps a part on one line, but on a phone under 390px, where the three columns do not fit, it breaks (ORC-669). */
const BREAKS_ON_SMALL_PHONE = "@min-[358px]:whitespace-nowrap";

/**
 * A note after the damage of an attack: on its own line and muted on a sheet under 840px, where the right column has no
 * room for it after the damage (ORC-669). On a wider sheet, a note that does not fit goes to the next line as a whole.
 */
const ATTACK_NOTE = `@max-[840px]:block @max-[840px]:text-xs @max-[840px]:text-ink-muted ${BREAKS_ON_SMALL_PHONE}`;

/** A part of a cell that stays on one line when the cell breaks. */
const Whole = ({ children }: { children: ReactNode }) => <span className="whitespace-nowrap">{children}</span>;

/** The dice and the type of the damage: "2d10 Fire". A magical damage type is in its color (ORC-649). */
const Damage = ({ dice, type }: AttackDamage) => (
  <span className={BREAKS_ON_SMALL_PHONE}>
    <Whole>{dice}</Whole>
    {type && (
      <>
        {" "}
        <Whole>{damageType(type)}</Whole>
      </>
    )}
  </span>
);

/** The name of the table for a screen reader. */
function captionOf(creature: boolean, weapons: boolean, cantrips: boolean) {
  if (creature) return "Attacks";
  if (weapons) return cantrips ? "Weapon and spell attacks" : "Weapon attacks";
  return "Spell attacks";
}

/**
 * The Attacks box, or nothing when the character has no attack. The 2024 sheet has no cantrip rows yet. `onFormUses`: a
 * click on the circles of a limited action of a form.
 */
export function AttacksBox({ sheet, onFormUses }: { sheet: Sheet; onFormUses?: SheetPlay["onFormUses"] }) {
  const cantrips = sheet.cantripAttacks;
  const { attacks: creatureAttacks = [], others = [], limits = [] } = sheet.form?.actions ?? {};
  const circles = limitCircles(limits, onFormUses);
  // For a weapon with no damage dice, such as the Net, the cell shows the damage modifier. A cantrip has dice.
  const withDice = creatureAttacks.length > 0 || cantrips.length > 0 || sheet.weaponAttacks.some((weapon) => weapon.damage !== undefined);
  // A condition or exhaustion that gives disadvantage on attack rolls marks the To hit of each row (ORC-500). The cell
  // keeps the space of the mark, so the table does not change when it comes.
  const attackDisadvantage = sheet.disadvantage.attacks;
  const weapons = sheet.weaponAttacks.length > 0;
  const rows = creatureAttacks.length + sheet.weaponAttacks.length + cantrips.length > 0;
  if (!rows && others.length === 0 && sheet.specialAttacks.length === 0) return null;
  return (
    <FramedBox label="Attacks">
      <SheetTape box="attacks" />
      {rows && (
        <>
          {/* A tag marks a weapon that is not proficient, and the attack shows as "+11" under "To hit" (ORC-485). Under
                840px the off-hand damage is on its own line. The cantrips come after the weapons (ORC-497). */}
          <Table
            caption={captionOf(creatureAttacks.length > 0, weapons, cantrips.length > 0)}
            headers={[
              "Name",
              "To hit",
              <span key="damage" className="@max-[719px]:ml-1">
                {withDice ? "Damage" : "Damage modifier"}
              </span>,
            ]}
          >
            {creatureAttacks.map((attack, i) => (
              <CreatureRows key={i} attack={attack} disadvantage={attackDisadvantage} circles={circles(attack.entry)} />
            ))}
            {sheet.weaponAttacks.map((weapon) => (
              <tr key={weapon.key}>
                <Td>
                  {weapon.name}
                  {weapon.mastery && (
                    <>
                      {" "}
                      <Tag>{weapon.mastery}</Tag>
                    </>
                  )}
                  {!weapon.proficient && (
                    <>
                      {" "}
                      <Tag>not proficient</Tag>
                    </>
                  )}
                </Td>
                <Td className="whitespace-nowrap tabular-nums">
                  {bonusStr(weapon.attackBonus)}
                  <DisadvantageMark causes={attackDisadvantage} keepSpace />
                </Td>
                {/* Under 720px the cell and its header have 8px at the left, not 4px, beside the 14.5px text (ORC-485). */}
                <Td className="@max-[719px]:pl-2">
                  {weapon.damage ? <Damage {...weapon.damage} /> : bonusStr(weapon.damageModifier)}
                  {weaponNotes(weapon).map((note) => (
                    <Fragment key={note}>
                      {" "}
                      <span className={ATTACK_NOTE}>{note}</span>
                    </Fragment>
                  ))}
                </Td>
              </tr>
            ))}
            {cantrips.map((cantrip) => (
              <CantripRow key={cantrip.key} cantrip={cantrip} disadvantage={attackDisadvantage} />
            ))}
          </Table>
        </>
      )}
      {others.length > 0 && (
        <div className="mt-2 px-1 text-[14.5px]">
          <DrawText.Provider value={damageWords}>
            <StatBlockEntries entries={others} afterName={circles} />
          </DrawText.Provider>
        </div>
      )}
      <FieldList
        fields={[
          ["Number of Attacks", sheet.numberOfAttacks > 1 ? [String(sheet.numberOfAttacks)] : []],
          ["Critical Hit with Weapons", sheet.criticalHitMinimum < 20 ? [criticalHitRolls(sheet.criticalHitMinimum)] : []],
        ]}
      />
      <Features items={sheet.specialAttacks} />
    </FramedBox>
  );
}

/** The rows of an attack of a creature: its numbers as printed, then the rest of its text, small, with no line between the two. */
function CreatureRows({ attack, disadvantage, circles }: { attack: FormAttack; disadvantage: readonly string[]; circles: ReactNode }) {
  const { entry, attackBonus, damage, rest } = attack;
  return (
    <>
      <tr>
        <Td joined>
          {entry.name}
          {entry.notes && (
            <>
              {" "}
              <Tag>{entry.notes}</Tag>
            </>
          )}
          {circles && <> {circles}</>}
        </Td>
        <Td joined className="whitespace-nowrap tabular-nums">
          {bonusStr(attackBonus)}
          <DisadvantageMark causes={disadvantage} keepSpace />
        </Td>
        <Td joined className="@max-[719px]:pl-2">
          {damage.map((part, i) => (
            <Fragment key={i}>
              {i > 0 && " plus "}
              <Damage {...part} />
            </Fragment>
          ))}
        </Td>
      </tr>
      <tr>
        <Td colSpan={3} className="text-[13px] leading-[1.4] text-ink-muted">
          <DrawText.Provider value={damageWords}>
            <StatBlockText text={rest} />
          </DrawText.Provider>
        </Td>
      </tr>
    </>
  );
}

/**
 * A row of an attack cantrip (ORC-497): the spell attack bonus with the disadvantage mark, as on a weapon row, or the
 * save of the target and the DC, "DEX DC 15". A save is a roll of the target, so it has no mark.
 */
function CantripRow({ cantrip, disadvantage }: { cantrip: CantripAttack; disadvantage: readonly string[] }) {
  const beams = beamsNote(cantrip.beams);
  return (
    <tr>
      <Td>{cantrip.name}</Td>
      <Td className={`tabular-nums ${BREAKS_ON_SMALL_PHONE}`}>
        {cantrip.save ? (
          <>
            <Whole>{abbr(cantrip.save.ability)}</Whole> <Whole>DC {cantrip.save.dc}</Whole>
          </>
        ) : (
          <Whole>
            {bonusStr(cantrip.attackBonus ?? 0)}
            <DisadvantageMark causes={disadvantage} keepSpace />
          </Whole>
        )}
      </Td>
      <Td className="@max-[719px]:pl-2">
        {cantrip.damage ? <Damage {...cantrip.damage} /> : "—"}
        {beams && (
          <>
            {" "}
            <span className={ATTACK_NOTE}>{beams}</span>
          </>
        )}
      </Td>
    </tr>
  );
}
