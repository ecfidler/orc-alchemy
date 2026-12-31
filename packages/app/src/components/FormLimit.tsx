// The circles of a limited action, trait or reaction of a form (ORC-662, docs/design/wild-shape.md "Limited actions and
// traits"). The Attacks box and the tab of the form show the same count.
import { SlotCircles } from "@orc-alchemy/ui";
import type { FormLimitCount } from "../engine/form-play.ts";
import type { SheetPlay } from "../engine/sheet-play.ts";
import type { StatBlockEntry } from "../engine/stat-block.ts";

/** The circles after the name of an entry; null for an entry with no limit. Without `onFormUses` they take no clicks. */
export const limitCircles =
  (limits: readonly FormLimitCount[], onFormUses: SheetPlay["onFormUses"]) =>
  ({ name, notes }: StatBlockEntry) => {
    const limit = notes === undefined ? undefined : limits.find((one) => one.name === name);
    if (!limit) return null;
    const { amount, spent } = limit;
    return (
      <span className="mx-0.5 inline-flex align-[-3px] [&_.ui-slot-circles]:[--circle-size:15px] [&_.ui-slot-circles]:[--circle-tap:24px] max-[719px]:[&_.ui-slot-circles]:[--circle-tap:40px]">
        <SlotCircles
          label={name}
          count={amount}
          marked={spent}
          mark="scribble"
          color="info"
          valueText={(marked, count) => `${marked} of ${count} spent`}
          countName={`${name} uses spent: ${spent} of ${amount}`}
          onChange={onFormUses && ((next) => onFormUses(name, next))}
        />
      </span>
    );
  };
