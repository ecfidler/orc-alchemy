// PROTOTYPE (ORC-640), throwaway: a copy of src/components/AttacksBox.tsx with the parts for a form.
// The Attacks box of the character sheet (docs/design/theme.md, "Attacks"): the weapon rows, then the attack cantrips
// (ORC-497), the number of attacks and the special attacks.
import { FramedBox } from "@orc-alchemy/ui";
import type { ReactNode } from "react";
import { Features } from "../../../src/components/EntrySection.tsx";
import { abbr, DisadvantageMark, FieldList, Table, Tag, Td } from "../../../src/components/sheet-parts.tsx";
import type { CantripAttack, Sheet } from "../../../src/engine/sheet.ts";
import { beamsNote, bonusStr, weaponNotes } from "../../../src/engine/sheet-text.ts";
import { LimitCircles, RunIn } from "../FormTab.tsx";
import { formActions } from "../form-sheet.ts";
import { useForm } from "../view.tsx";

/** A note after the damage of an attack: on its own line and muted under 720px. */
const ATTACK_NOTE = "@max-[719px]:block @max-[719px]:text-xs @max-[719px]:text-ink-muted";

/** The Attacks box, or nothing when the character has no attack. The 2024 sheet has no cantrip rows yet. */
export function AttacksBox({ sheet }: { sheet: Sheet }) {
  const view = useForm();
  const form = view ? formActions(view.monster) : { attacks: [], others: [] };
  // A form that cannot cast has no attack cantrips.
  const cantrips = view?.noCast ? [] : sheet.cantripAttacks;
  // For a weapon with no damage dice, such as the Net, the cell shows the damage modifier. A cantrip has dice.
  const withDice = form.attacks.length > 0 || cantrips.length > 0 || sheet.weaponAttacks.some((weapon) => weapon.damage !== undefined);
  // A condition or exhaustion that gives disadvantage on attack rolls marks the To hit of each row (ORC-500). The cell
  // keeps the space of the mark, so the table does not change when it comes.
  const attackDisadvantage = sheet.disadvantage.attacks;
  const weapons = sheet.weaponAttacks.length > 0 || form.attacks.length > 0;
  if (form.others.length === 0 && !weapons && cantrips.length === 0 && sheet.specialAttacks.length === 0) return null;
  return (
    <FramedBox label="Attacks">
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
            {form.attacks.map(({ entry, bonus, damage, rest }) => (
              <FormRow
                key={entry.name}
                name={
                  <>
                    {entry.name}
                    {entry.notes && <Tag>{entry.notes}</Tag>}
                    <LimitCircles entry={entry} />
                  </>
                }
                rest={rest}
              >
                <Td className="whitespace-nowrap tabular-nums !border-b-0">
                  {bonus}
                  <DisadvantageMark causes={attackDisadvantage} keepSpace />
                </Td>
                <Td className="!border-b-0 @max-[719px]:pl-2">{damage}</Td>
              </FormRow>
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
                <Td className="whitespace-nowrap @max-[719px]:pl-2">
                  {weapon.damage ?? bonusStr(weapon.damageModifier)}
                  {weaponNotes(weapon).map((note) => (
                    <span key={note} className={ATTACK_NOTE}>
                      {" "}
                      {note}
                    </span>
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
      {form.others.length > 0 && (
        <div data-form-actions="" className="grid gap-1.5 text-[14.5px]">
          {form.others.map((entry) => (
            <RunIn key={entry.name} entry={entry} />
          ))}
        </div>
      )}
      {sheet.numberOfAttacks > 1 && <FieldList fields={[["Number of Attacks", [String(sheet.numberOfAttacks)]]]} />}
      <Features items={sheet.specialAttacks} />
    </FramedBox>
  );
}

/** An attack of the form: its row, then the rest of its text, small, in a row of its own. */
function FormRow({ name, rest, children }: { name: ReactNode; rest: string; children: ReactNode }) {
  return (
    <>
      <tr>
        <Td className="!border-b-0">{name}</Td>
        {children}
      </tr>
      <tr>
        <td colSpan={3} className="border-b border-rule-strong bg-panel pr-1.5 pb-1 pl-1 text-[13px] leading-[1.4] text-ink-muted [text-wrap:pretty]">
          {rest}
        </td>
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
      <Td className="whitespace-nowrap tabular-nums">
        {cantrip.save ? (
          `${abbr(cantrip.save.ability)} DC ${cantrip.save.dc}`
        ) : (
          <>
            {bonusStr(cantrip.attackBonus ?? 0)}
            <DisadvantageMark causes={disadvantage} keepSpace />
          </>
        )}
      </Td>
      <Td className="whitespace-nowrap @max-[719px]:pl-2">
        {cantrip.damage ?? "—"}
        {beams && <span className={ATTACK_NOTE}> {beams}</span>}
      </Td>
    </tr>
  );
}
