// The gallery page (ORC-417): each control of the package in its states, with sample data that has no 5e words.
// The app shows it at /dev/ui in its own chunk. A person uses it to try a control by hand and to take a screenshot
// of a control alone. The theme toggle of the app changes the mode; the page is usable from 320px.
import { useEffect } from "react";
import { CONTROL_SECTIONS } from "./controls/index.ts";
import type { GallerySection } from "./parts.tsx";
import { SURFACE_SECTIONS } from "./surfaces/index.ts";
import { THEME_SECTIONS } from "./theme.tsx";

/** The sections in page order: the theme, the controls of a form, then the parts that open or that lay out a page. */
export const GALLERY_SECTIONS: readonly GallerySection[] = [...THEME_SECTIONS, ...CONTROL_SECTIONS, ...SURFACE_SECTIONS];

/**
 * The gallery page. `sections` are sections of the app that come after the sections of the package, such as the item
 * view (ORC-555): the package cannot import the parts of the app, so the app gives them.
 */
export function Gallery({ sections = [] }: { sections?: readonly GallerySection[] }) {
  const all = [...GALLERY_SECTIONS, ...sections];
  // The app loads the page in its own chunk, after the browser went to the place that the address names. So the
  // page goes there itself, one time, when it shows.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView();
  }, []);
  return (
    <>
      <h1 className="text-xl">UI gallery</h1>
      <p className="mt-1 text-sm text-ink-muted">Each control of the UI package in its states. The data is sample data.</p>
      <nav aria-label="Sections" className="mt-4">
        <ul className="flex flex-wrap gap-x-4 gap-y-1 font-sans text-[13px] font-semibold">
          {all.map(({ id, title }) => (
            <li key={id}>
              <a href={`#${id}`} className="underline">
                {title}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      {all.map(({ id, title, Body }) => (
        <section key={id} aria-labelledby={id} className="mt-10 min-w-0">
          <h2 id={id} className="mb-4 scroll-mt-4 border-b border-rule pb-1 text-lg font-medium">
            {title}
          </h2>
          <Body />
        </section>
      ))}
    </>
  );
}
