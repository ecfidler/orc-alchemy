// The click of a link that also has its own work in the app.
import type { MouseEvent } from "react";

/** True when a modifier key gives the click to the browser: it opens another tab or window, or downloads the link. */
export const opensElsewhere = ({ metaKey, ctrlKey, shiftKey, altKey }: MouseEvent) => metaKey || ctrlKey || shiftKey || altKey;
