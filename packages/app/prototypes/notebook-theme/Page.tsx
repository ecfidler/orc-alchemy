// PROTOTYPE, throwaway: the shell of the app around a page, with the switches of the mixer as data attributes.
import { type FlagColor, FlagTab, FlagTabs, Shell } from "@orc-alchemy/ui";
import { type CSSProperties, type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { Potion } from "../../src/components/Potion.tsx";
import type { Doodle } from "./doodles.ts";
import { PEOPLE_BY_KEY } from "./people.ts";
import { DieCut, StickerIcon } from "./StickerIcon.tsx";
import { ABILITY_INK, DAMAGE, inkVars, type Mix, STRIPES, teeth } from "./stationery.ts";

const TABS: { label: string; short?: string; color: FlagColor; to?: string }[] = [
  { label: "Characters", color: "yellow", to: "#characters" },
  { label: "Compendium", color: "purple" },
  { label: "Import", color: "blue" },
  { label: "My Content", short: "Content", color: "green" },
  { label: "Preferences", short: "Prefs", color: "orange" },
];

type PageProps = { mix: Mix; current?: string; doodles?: Doodle[]; image?: string | null; children: ReactNode };

/** `image` is the image link of the character. Without one, there is no photo. */
export function NotebookPage({ mix, current, doodles = [], image, children }: PageProps) {
  const root = useRef<HTMLDivElement>(null);
  const on = (part: Mix["on"][number]) => mix.on.includes(part);
  useStampedBoxes(root);
  useDamageWords(root, on("damage"));
  const color = mix.color ?? mix.who;
  return (
    <div
      ref={root}
      className="nb"
      data-on={mix.on.join(" ")}
      data-ruling={mix.ruling}
      data-tape={mix.tape}
      data-tabs={mix.tabs}
      data-conditions={mix.conditions}
      style={inkVars(color)}
    >
      <style>{COLOR_CSS}</style>
      <Shell
        width="standard"
        logo={
          <a href="#home" aria-label="Alchemy 5e, Home" className="inline-flex items-center gap-2.5 text-ink no-underline">
            <Potion size={32} />
            <span className="text-xl leading-none font-[560] tracking-[-0.01em] whitespace-nowrap">
              Alchemy
              <small className="ml-1 align-[3px] font-sans text-[10.5px] font-semibold tracking-[0.1em] text-ink-muted">5E</small>
            </span>
          </a>
        }
        nav={
          <>
            <FlagTabs label="Main">
              {TABS.map((tab) => (
                <FlagTab
                  key={tab.label}
                  color={tab.color}
                  short={tab.short ?? tab.label}
                  current={tab.label === current}
                  render={<a href={tab.to ?? "#"} onClick={tab.to ? undefined : (event) => event.preventDefault()} />}
                >
                  {tab.label}
                </FlagTab>
              ))}
            </FlagTabs>
            {on("photo") && image && (
              <Photo key={image} name={PEOPLE_BY_KEY[mix.who].name.split(" ")[0]} image={image} ink={color} className="rail-photo" taped={on("strips")} />
            )}
            {on("doodles") && doodles.length > 0 && (
              <div className="doodles" aria-hidden="true">
                {doodles.map(({ icon, from }) => (
                  <span key={icon} title={from}>
                    <StickerIcon name={icon} />
                  </span>
                ))}
              </div>
            )}
          </>
        }
      >
        {children}
      </Shell>
    </div>
  );
}

type PhotoProps = { name: string; image: string; ink: string; taped?: boolean; className?: string; vars?: CSSProperties };

/** An instant photo of the character. An image that does not load leaves no empty photo, as in the list of characters. */
export function Photo({ name, image, ink, taped = false, className = "", vars = inkVars(ink) }: PhotoProps) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <figure className={`photo ${className}`} style={vars}>
      {taped && <span className="washi" />}
      <img src={image} alt="" onError={() => setFailed(true)} />
      <figcaption>{name}</figcaption>
    </figure>
  );
}

/** A sticker with a pixel icon, cut around the shape of the icon. A size of 24 times a whole number keeps the pixels sharp. */
export function IconSticker({ icon, ink, size = 48, tilt = -6 }: { icon: string; ink: string; size?: number; tilt?: number }) {
  return (
    <span className="icon-sticker" style={{ ...inkVars(ink), "--size": `${size}px`, rotate: `${tilt}deg` } as CSSProperties} aria-hidden="true">
      <DieCut name={icon} />
      <StickerIcon name={icon} />
    </span>
  );
}

const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z]+/g, "-")
    .replace(/^-|-$/g, "");

/** Marks each box of the sheet with the name of its label, and each token with its text, so that the CSS can find it. */
function useStampedBoxes(root: React.RefObject<HTMLElement>) {
  useLayoutEffect(() => {
    const element = root.current;
    if (!element) return;
    const stamp = () => {
      for (const box of element.querySelectorAll<HTMLElement>(".ui-framed-box")) {
        const label = box.querySelector(":scope > .ui-label:last-child, :scope > .ui-framed-box-foot > .ui-label")?.textContent;
        if (label && box.dataset.box !== slug(label)) box.dataset.box = slug(label);
      }
      for (const token of element.querySelectorAll<HTMLElement>(".ui-token")) {
        const text = slug(token.querySelector(".ui-token-label")?.textContent ?? "");
        if (token.dataset.token !== text) token.dataset.token = text;
      }
    };
    stamp();
    const observer = new MutationObserver(stamp);
    observer.observe(element, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [root]);
}

const TYPES = Object.keys(DAMAGE);
const WORDS = new RegExp(`\\b(${TYPES.map((t) => t[0].toUpperCase() + t.slice(1)).join("|")})\\b(?! [A-Z])|\\b(${TYPES.join("|")})\\b(?= damage)`, "g");

/** Colors the damage words of the page with the CSS Custom Highlight API, which adds no element to the text. */
function useDamageWords(root: React.RefObject<HTMLElement>, on: boolean) {
  useLayoutEffect(() => {
    const element = root.current;
    const registry = typeof CSS !== "undefined" && "highlights" in CSS ? CSS.highlights : undefined;
    if (!element || !registry || !on) return;
    const paint = () => {
      const found = new Map<string, Range[]>(TYPES.map((type) => [type, []]));
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (node.parentElement?.closest("button, .mixer, style, h1, .no-ink")) continue;
        for (const match of (node.nodeValue ?? "").matchAll(WORDS)) {
          const range = document.createRange();
          range.setStart(node, match.index);
          range.setEnd(node, match.index + match[0].length);
          found.get(match[0].toLowerCase())?.push(range);
        }
      }
      for (const [type, ranges] of found) registry.set(`damage-${type}`, new Highlight(...ranges));
    };
    paint();
    let frame = 0;
    const observer = new MutationObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(paint);
    });
    observer.observe(element, { childList: true, subtree: true, characterData: true });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      for (const type of TYPES) registry.delete(`damage-${type}`);
    };
  }, [root, on]);
}

const DARK = ':root[data-theme="dark"]';
/** The skills are in the order of the sheet, so the place of a skill gives its ability. */
const SKILLS = "dex wis int str cha int wis cha int wis int wis cha cha int dex dex wis".split(" ");
const ORDER = ["str", "dex", "con", "int", "wis", "cha"];
const inkRule = (selector: string, [light, dark]: [string, string]) =>
  `.nb[data-on~="ability"] ${selector}{--a:${light}}${DARK} .nb[data-on~="ability"] ${selector}{--a:${dark}}`;

const COLOR_CSS = [
  `.nb{--teeth:${teeth(20)};--teeth-label:${teeth(18)};--stripes:${STRIPES}}`,
  ...Object.entries(DAMAGE).flatMap(([type, [light, dark]]) => [
    `::highlight(damage-${type}){color:${light}}`,
    `${DARK}::highlight(damage-${type}),${DARK} *::highlight(damage-${type}){color:${dark}}`,
  ]),
  ...ORDER.flatMap((ability, i) => [
    inkRule(`.ui-stat-box:nth-child(${i + 1})`, ABILITY_INK[ability]),
    inkRule(`[data-box="saving-throws"] li:nth-child(${i + 1})`, ABILITY_INK[ability]),
  ]),
  ...SKILLS.map((ability, i) => inkRule(`[data-box="skills"] li:nth-child(${i + 1})`, ABILITY_INK[ability])),
].join("\n");
