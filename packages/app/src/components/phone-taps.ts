// The mark of the phone taps (ORC-488, ORC-489, ORC-491, ORC-604; index.css): narrower than 720px, each control of a page with
// the mark has a tap area 40px high.
import { useEffect } from "react";

/**
 * The pages with the phone taps: the builder, the homebrew forms with the Review uses page, and My Content with the
 * page of a pack. The Level up popup has them too, because it opens on the sheet, which has no mark.
 */
type TapsMark = "builder" | "forms" | "my-content" | "level-up";

/**
 * Puts the mark `data-<mark>` on the root while the page shows. The mark is on the root, and not on the page, because
 * the dialogs, the menus and the toast of the page portal to the body.
 */
export function usePhoneTaps(mark: TapsMark) {
  useEffect(() => {
    document.documentElement.toggleAttribute(`data-${mark}`, true);
    return () => {
      document.documentElement.toggleAttribute(`data-${mark}`, false);
    };
  }, [mark]);
}
