// The hook `wild-shape-forms`: the known Beast forms of Druid Wild Shape
// (SRD 5.2.1 p42; ORC-236). Calls at Druid levels 2, 4, and 8 add 4, 2, and 2
// forms to one shared ref pool. Options are built lazily from the on-demand
// `srd52-monsters` pack plus any homebrew packs so characters without Wild
// Shape never load monster data.

import { z } from "zod";
import { type Option, option, type Prereq, selection } from "../../core/template.ts";
import { SRD_MONSTERS_PACK } from "../../format/keys.ts";
import { ContentReference } from "../../format/schema.ts";
import { ADD_ORDER, type Built2024, m } from "../built.ts";
import { type Content, recordsOf } from "../content.ts";
import { getSrdMonsters } from "../monsters.ts";
import { defineHook } from "./hook.ts";

function monsterRecords(content: Content) {
  const hasSrdMonsters = content.packs.some((pack) => pack.pack.id === SRD_MONSTERS_PACK);
  const packs = hasSrdMonsters ? content.packs : [getSrdMonsters(), ...content.packs];
  return recordsOf({ packs }, "monsters");
}

function beastOptions(content: Content): Option<Built2024>[] {
  return monsterRecords(content)
    .filter(({ record }) => record.creatureType === "beast")
    .map(({ reference, record }) => {
      const prereqs: Prereq<Built2024>[] = [
        {
          label: "Challenge Rating within your Wild Shape limit",
          hideIfFail: true,
          canChoose: (built) => built.wildShape !== null && record.challengeRating <= built.wildShape.maxChallengeRating,
        },
      ];
      if ((record.speed.fly ?? 0) > 0) {
        prereqs.push({
          label: "Wild Shape allows a Fly Speed",
          hideIfFail: true,
          canChoose: (built) => Boolean(built.wildShape?.flySpeed),
        });
      }
      return option<Built2024>({
        key: reference,
        name: record.name,
        modifiers: [m.update("wildShape", (ws) => (ws ? { ...ws, forms: [...ws.forms, reference] } : null), { order: ADD_ORDER, name: record.name })],
        prereqs,
      });
    });
}

export const wildShapeFormsHook = defineHook({
  name: "wild-shape-forms",
  args: z.strictObject({
    /** The number of known Beast forms that this call adds to the pool. */
    count: z.int().min(1),
    /** The class that owns the pool. Without it, the record that calls the hook. */
    class: ContentReference.optional(),
  }),
  apply: ({ count, class: classRef }, call) => {
    const of = classRef ?? call.record;
    return {
      modifiers: [],
      selections: [
        selection<Built2024>({
          name: "Wild Shape Forms",
          ref: ["class", of, "wild-shape-forms"],
          min: count,
          max: count,
          multiselect: true,
          tags: ["wild-shape-forms", "monsters"],
          options: () => beastOptions(call.content),
        }),
      ],
    };
  },
});
