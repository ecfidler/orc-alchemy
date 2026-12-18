// A group of a builder step with a heading (ORC-504): the Skills, Languages and Tools groups of the Proficiencies step,
// and the four groups of the Description step.
import { SectionRule } from "@orc-alchemy/ui";
import { type ReactNode, useId } from "react";

/**
 * A group with an h3 SectionRule. The heading is the name of the group for a screen reader. `className` gives the
 * space between the parts of the group, for example `space-y-4`.
 */
export function StepGroup({ name, className, children }: { name: string; className: string; children: ReactNode }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className={`pt-2 ${className}`}>
      <SectionRule level={3} id={id}>
        {name}
      </SectionRule>
      {children}
    </div>
  );
}
