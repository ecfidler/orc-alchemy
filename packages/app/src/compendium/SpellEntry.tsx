// The parts of a spell entry (ORC-399, docs/design/compendium.md "The spell entry" and "The spells of a class"): the
// level line, the facts, the text, the classes and the link to the forms. The facts and the text are the parts of the spell
// view of the sheet. The text of an SRD spell is in the engine package, so it has no marked links.

import { Fragment } from "react";
import { SpellFacts, SpellText } from "../components/SpellView.tsx";
import { levelLine } from "../engine/spell-text.ts";
import { Part, Relation } from "./entry-parts.tsx";
import type { CompendiumIndex, CompendiumItem } from "./index.ts";
import { FormsLink } from "./MonsterEntry.tsx";
import { spellForms } from "./monster-list.ts";
import { schoolText, spellLevel } from "./spell-list.ts";

/**
 * The level line, such as "3rd-level evocation" or "Evocation cantrip", with "(ritual)" when it applies. A pack spell
 * whose pack gives no level has only its school, and with no school no line.
 */
function levelOf(item: CompendiumItem): string | undefined {
  const spell = item.spell;
  if (spell === undefined) return undefined;
  const level = spellLevel(item);
  const line = level === undefined ? schoolText(item) : levelLine(spell);
  if (line === "") return undefined;
  return spell.ritual ? `${line} (ritual)` : line;
}

/** The parts of a spell entry. A field that the pack does not give has no line. */
export function SpellParts({ item, index }: { item: CompendiumItem; index: CompendiumIndex }) {
  const line = levelOf(item);
  const classes = index.spellClasses(item);
  const forms = spellForms(index, item.key);
  return (
    <>
      {line && <p className="italic">{line}</p>}
      <SpellFacts record={item.spell} />
      {item.spell?.description ? (
        // The text measure of an entry, so the rule above "At Higher Levels" ends with the text (ORC-407).
        <SpellText record={item.spell} className="max-w-[36rem]" />
      ) : (
        <p className="mt-3">The pack gives no text for this spell.</p>
      )}
      {classes.length > 0 && (
        <Part heading="Classes">
          <p>
            {classes.map((key, i) => (
              <Fragment key={key}>
                {i > 0 && ", "}
                <Relation index={index} type="classes" itemKey={key} />
              </Fragment>
            ))}
          </p>
        </Part>
      )}
      {forms && (
        <Part heading="Forms">
          <FormsLink {...forms} />
        </Part>
      )}
    </>
  );
}
