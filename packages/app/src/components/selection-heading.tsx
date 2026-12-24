// The heading of a selection (ORC-58, ORC-340): its name and its left mark, and the hidden comma that a screen reader
// reads after a name with a mark.
import { LeftMark } from "@orc-alchemy/ui";
import type { BuilderSelection } from "../engine/builder.ts";
import { useRepeatsStep, useSectionLevel, useSectionName } from "./builder-context.tsx";

/**
 * A comma for a screen reader after a name that a mark or a value follows: "Languages, Choose 2". It is in the line, so
 * no space comes before it, and it does not show.
 */
export const Comma = () => <span className="text-[1px] opacity-0">,</span>;

/**
 * A selection's name and its left mark at the right (docs/design/character-builder.md, "Marks, not sentences"): "Choose
 * 2", "Remove 1" or "Done". The mark has a fixed place, so a pick does not move the heading or change its size.
 * The mark is a part of the heading text: "Languages, Choose 2". When the open step has another section of the same
 * name, the name has the sources of the selection (spec, "Text"). `name` replaces the name, for a section that names
 * its source in its own way, such as "Ability Score Improvement: Fighter 4". The heading is an h3, or an h4 under a
 * group heading (useSectionLevel). The name does not show again the name of the step (HeadingName).
 */
export function Heading({ id, selection, name: own }: { id: string; selection: BuilderSelection; name?: string }) {
  // On a step with two sections of one name, the name has the source: "Skill Proficiency: Fighter".
  const sectionName = useSectionName(selection);
  const name = own ?? sectionName;
  const H = useSectionLevel() === 4 ? "h4" : "h3";
  return (
    <H id={id} className={HEADING_CLASSES}>
      <HeadingName name={name} />
      <LeftMark left={selection.remaining} />
    </H>
  );
}

/**
 * The name in a selection heading, with the comma before its mark. A name that is the name of the step, such
 * as "Race" on the Race step, is for a screen reader only (ORC-429): the step title shows it, and the heading shows
 * only the mark.
 */
export function HeadingName({ name }: { name: string }) {
  const repeats = useRepeatsStep(name);
  return (
    <span className={repeats ? "sr-only" : "min-w-0"}>
      {name}
      <Comma />
    </span>
  );
}

/**
 * The title of a wide dialog that makes the picks of a selection: its name, and its count at the right. "Done" is green
 * there: nothing is left to pick. Without `left` it has no count.
 */
export function CountTitle({ title, left }: { title: string; left: number | undefined }) {
  return (
    <h2 className="flex items-center gap-3 text-[22px] leading-[1.15] font-semibold max-[600px]:text-[19px]">
      <span className="min-w-0">
        {title}
        {left !== undefined && <Comma />}
      </span>
      {left !== undefined && <LeftMark left={left} success />}
    </h2>
  );
}

/** The classes of a selection heading: the name at the left, and the mark at the right. */
export const HEADING_CLASSES = "flex items-center gap-3 font-sans text-[15px] font-bold leading-6";
