// The buttons of a card in a list that the user orders, such as a feature (ORC-511, docs/design/homebrew-forms.md
// "Features"): Move up, Move down, Duplicate and the X, at the end of the top row of the card.
import { Button, XButton } from "@orc-alchemy/ui";

/** What the buttons of a card do. Card shows them when it has them. */
export interface CardActions {
  /** The name of the card in the names of the buttons, such as "feature 2": "Move feature 2 up", "Delete feature 2". */
  name: string;
  /** The card is the first of the list: its Move up is disabled. */
  first: boolean;
  /** The card is the last of the list: its Move down is disabled. */
  last: boolean;
  onMove: (way: "up" | "down") => void;
  onDuplicate: () => void;
  onDelete: () => void;
}

// Under 720px a button of a form is 40px high (index.css); the arrows are 40px wide too, as the X.
const ARROW = "max-[719.98px]:min-w-[40px]";

/**
 * The buttons, in one group: two ghost arrows with the up and down icons, as the arrows of MoveList, a ghost
 * Duplicate button, and the X. A move that cannot act is disabled and keeps its place. Each button has
 * `data-card-action`, so that the owner of the list can put the focus on it after a change.
 */
export function CardActionButtons({ actions: { name, first, last, onMove, onDuplicate, onDelete } }: { actions: CardActions }) {
  return (
    // The group is as high as a field, and its buttons are at its middle, as the X is.
    <div data-card-actions="" className="flex min-h-[34px] items-center gap-x-[10px] min-[520px]:ml-auto">
      <Button size="small" icon="up" className={ARROW} data-card-action="up" aria-label={`Move ${name} up`} disabled={first} onClick={() => onMove("up")} />
      <Button
        size="small"
        icon="down"
        className={ARROW}
        data-card-action="down"
        aria-label={`Move ${name} down`}
        disabled={last}
        onClick={() => onMove("down")}
      />
      <Button size="small" data-card-action="duplicate" aria-label={`Duplicate ${name}`} onClick={onDuplicate}>
        Duplicate
      </Button>
      <XButton aria-label={`Delete ${name}`} onClick={onDelete} />
    </div>
  );
}
