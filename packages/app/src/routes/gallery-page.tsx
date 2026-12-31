// The page at /dev/ui (ORC-417): the gallery of the UI package, with the sections of the app after its own. The package
// cannot import the parts of the app, so the app gives them.
import { Gallery, type GallerySection } from "@orc-alchemy/ui/gallery";
import { STAT_BLOCK_SECTION } from "../components/stat-block-gallery.tsx";
import { ITEM_VIEW_SECTION } from "../items/item-view-gallery.tsx";

const APP_SECTIONS: readonly GallerySection[] = [ITEM_VIEW_SECTION, STAT_BLOCK_SECTION];

export function GalleryPage() {
  return <Gallery sections={APP_SECTIONS} />;
}
