// The Attacks box of the character sheet (docs/design/theme.md, "Attacks"): the weapon rows, then the attack cantrips
// (ORC-497), the number of attacks and the special attacks.
import { FramedBox } from "@orc-alchemy/ui";
import { Fragment, type ReactNode } from "react";
import type { AttackDamage, CantripAttack, Sheet } from "../engine/sheet.ts";
import { beamsNote, bonusStr, weaponNotes } from "../engine/sheet-text.ts";
import { damageType } from "./DamageWords.tsx";
import { Features } from "./EntrySection.tsx";
import { SheetTape } from "./SheetTape.tsx";
import { abbr, DisadvantageMark, FieldList, Table, Tag, Td } from "./sheet-parts.tsx";

/**
 * A note after the damage of an attack: on its own line and muted on a sheet under 840px, where the right column has no
 * room for it after the damage (ORC-669). On a wider sheet, a note that does not fit goes to the next line as a whole.
 */
const ATTACK_NOTE = "@max-[839px]:block @max-[839px]:text-xs @max-[839px]:text-ink-muted @min-[840px]:whitespace-nowrap";

/** A cell that breaks between its parts on a phone under 390px, where the three columns do not fit on one line (ORC-669). */
const BREAKS_ON_SMALL_PHONE = "@min-[358px]:whitespace-nowrap";

/** The damage cell. From 840px it breaks too, before a note that does not fit. */
const DAMAGE_CELL = "@min-[358px]:@max-[839px]:whitespace-nowrap @max-[719px]:pl-2";

/** A part of a cell that stays on one line when the cell breaks. */
const Whole = ({ children }: { children: ReactNode }) => <span className="whitespace-nowrap">{children}</span>;

/** The dice and the type of the damage: "2d10 Fire". A magical damage type is in its color (ORC-649). */
const Damage = ({ dice, type }: AttackDamage) => (
  <>
    <Whole>{dice}</Whole>
    {type && (
      <>
        {" "}
        <Whole>{damageType(type)}</Whole>
      </>
    )}
  </>
);

/** The Attacks box, or nothing when the character has no attack. The 2024 sheet has no cantrip rows yet. */
export function AttacksBox({ sheet }: { sheet: Sheet }) {
  const cantrips = sheet.cantripAttacks;
  // For a weapon with no damage dice, such as the Net, the cell shows the damage modifier. A cantrip has dice.
  const withDice = cantrips.length > 0 || sheet.weaponAttacks.some((weapon) => weapon.damage !== undefined);
  // A condition or exhaustion that gives disadvantage on attack rolls marks the To hit of each row (ORC-500). The cell
  // keeps the space of the mark, so the table does not change when it comes.
  const attackDisadvantage = sheet.disadvantage.attacks;
  const weapons = sheet.weaponAttacks.length > 0;
  if (!weapons && cantrips.length === 0 && sheet.specialAttacks.length === 0) return null;
  return (
    <FramedBox label="Attacks">
      <SheetTape box="attacks" />
      {(weapons || cantrips.length > 0) && (
        <>
          {/* A tag marks a weapon that is not proficient, and the attack shows as "+11" under "To hit" (ORC-485). Under
                720px the off-hand damage is on its own line. The cantrips come after the weapons (ORC-497). */}
          <Table
            caption={weapons && cantrips.length > 0 ? "Weapon and spell attacks" : weapons ? "Weapon attacks" : "Spell attacks"}
            headers={[
              "Name",
              "To hit",
              <span key="damage" className="@max-[719px]:ml-1">
                {withDice ? "Damage" : "Damage modifier"}
              </span>,
            ]}
          >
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
                <Td className={DAMAGE_CELL}>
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
      {sheet.numberOfAttacks > 1 && <FieldList fields={[["Number of Attacks", [String(sheet.numberOfAttacks)]]]} />}
      <Features items={sheet.specialAttacks} />
    </FramedBox>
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
      <Td className={DAMAGE_CELL}>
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
