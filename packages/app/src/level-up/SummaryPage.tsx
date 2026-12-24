// The page Summary of the Level up popup (docs/design/level-up.md, "Choices that are left"): the box with the choices
// that are still open. The list of the changes comes under it (ORC-603).
import { Button } from "@orc-alchemy/ui";
import { Fragment } from "react";
import { Link, useParams } from "react-router";
import { opensElsewhere } from "../components/link-click.ts";
import { stepHash } from "../engine/builder.ts";
import { firstOpenStep, type LevelUpPageId } from "../engine/level-up.ts";
import type { LevelUpFrame } from "./frame.ts";
import { BUILT_PAGES } from "./run.ts";

export interface SummaryPageProps {
  frame: LevelUpFrame;
  onPage: (page: LevelUpPageId) => void;
  /** Closes the popup and goes to the path. It asks first when there are picks to lose. */
  onLeave: (path: string) => void;
}

export function SummaryPage({ frame, onPage, onLeave }: SummaryPageProps) {
  // The sheet and the builder both have the id of the open character in their address.
  const { id: characterId } = useParams() as { id: string };
  const open = frame.pages.filter(({ left }) => left > 0);
  const earlier = firstOpenStep(frame.before.steps);
  if (open.length === 0 && earlier === null) return null;
  const builder = earlier && `/build/${characterId}#${stepHash(earlier)}`;
  return (
    <div className="space-y-2 border border-rule-strong bg-paper-raised px-3 py-2.5 text-[15.5px]">
      {open.length > 0 && (
        <p className="ui-tap-links">
          Still to choose:{" "}
          {open.map(({ id, name }, i) => (
            <Fragment key={id}>
              {i > 0 && ", "}
              {BUILT_PAGES.includes(id) ? (
                <Button variant="link" onClick={() => onPage(id)}>
                  {name}
                </Button>
              ) : (
                name
              )}
            </Fragment>
          ))}
          . You can also choose later in the character builder.
        </p>
      )}
      {builder && (
        <p>
          Choices from earlier levels are still open.{" "}
          <Link
            to={builder}
            className="inline-flex items-center underline underline-offset-2 max-[719px]:min-h-10"
            onClick={(event) => {
              // The popup then stays open.
              if (opensElsewhere(event)) return;
              event.preventDefault();
              onLeave(builder);
            }}
          >
            Open the character builder
          </Link>
        </p>
      )}
    </div>
  );
}
