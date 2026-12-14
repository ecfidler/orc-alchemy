import { Button as BaseButton } from "@base-ui/react/button";
import { type ComponentProps, forwardRef } from "react";

export type ListRowProps = Omit<ComponentProps<typeof BaseButton>, "className" | "render" | "type" | "nativeButton"> & {
  /** Layout and spacing classes, for example the padding of the row. Colors and borders come from the row. */
  className?: string;
  /**
   * The look of the row while it is current: "ink", the ink fill (the default), or "tint", the panel fill with an ink
   * bar at the left, for a list where the ink fill would read as a pick (ORC-488). A list can make the name of its
   * current row bold too, as the spell lists do.
   */
  currentLook?: "ink" | "tint";
};

/**
 * A row of a list as a button: flat, the full width, with a hairline under
 * it. It is a grid of two columns: the content, then an optional part at the
 * end, for example a mark or tags. Under a mouse or the keyboard focus it has
 * the panel fill. With `aria-current` it has the ink fill and paper text, and
 * its focus ring is paper, as a ghost button turns solid, or with
 * `currentLook="tint"` the panel fill and an ink bar. The rows of
 * ListModal are ListRows. It gives a ref. With `disabled` and
 * `focusableWhenDisabled`, the row keeps its place in the Tab order and in
 * the arrow keys of a list, and a click does nothing.
 */
export const ListRow = forwardRef<HTMLButtonElement, ListRowProps>(function ListRow({ className, currentLook, ...props }, ref) {
  return (
    <BaseButton
      {...props}
      ref={ref}
      type="button"
      data-current-look={currentLook === "tint" ? "tint" : undefined}
      className={className ? `ui-list-row ${className}` : "ui-list-row"}
    />
  );
});
