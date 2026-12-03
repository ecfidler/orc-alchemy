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

export function Gallery() {
  // The app loads the page in its own chunk, after the browser went to the place that the address names. So the
  // page goes there itself, one time, when it shows.
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (id) document.getElementById(id)?.scrollIntoView();
  }, []);
  return (
    <>
      <h1 className="text-xl">UI gallery</h1>
      <p className="mt-1 text-sm text-ink-muted">Each control of the UI package in its states. The data is sample data.</p>
      <nav aria-label="Sections" className="mt-4">
        <ul className="flex flex-wrap gap-x-4 gap-y-1 font-sans text-[13px] font-semibold">
          {GALLERY_SECTIONS.map(({ id, title }) => (
            <li key={id}>
              <a href={`#${id}`} className="underline">
                {title}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      {GALLERY_SECTIONS.map(({ id, title, Body }) => (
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
