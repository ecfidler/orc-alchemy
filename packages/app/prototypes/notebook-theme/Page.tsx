// PROTOTYPE, throwaway: the shell of the app around a page, with the switches of the mixer as data attributes.
import { type FlagColor, FlagTab, FlagTabs, PixelIcon, type PixelIconName, Shell } from "@orc-alchemy/ui";
import { type CSSProperties, type ReactNode, useLayoutEffect, useRef } from "react";
import { Potion } from "../../src/components/Potion.tsx";
import { DieCut, StickerIcon } from "./StickerIcon.tsx";
import { ABILITY_INK, CLASSES, DAMAGE, inkVars, type Mix } from "./stationery.ts";

const TABS: { label: string; short?: string; color: FlagColor; to?: string }[] = [
  { label: "Characters", color: "yellow", to: "#characters" },
  { label: "Compendium", color: "purple" },
  { label: "Import", color: "blue" },
  { label: "My Content", short: "Content", color: "green" },
  { label: "Preferences", short: "Prefs", color: "orange" },
];

export function NotebookPage({ mix, current, children }: { mix: Mix; current?: string; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const on = (part: Mix["on"][number]) => mix.on.includes(part);
  useStampedBoxes(root);
  useDamageWords(root, on("damage"));
  const ink = CLASSES[mix.who];
  const color = mix.color ?? mix.who;
  return (
    <div ref={root} className="nb" data-on={mix.on.join(" ")} data-ruling={mix.ruling} data-tape={mix.tape} style={inkVars(color)}>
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
            {on("photo") && <Photo name={SHORT[mix.who]} ink={color} icon={ink.icon} className="rail-photo" clip />}
            {on("doodles") && (
              <div className="doodles" aria-hidden="true">
                {(["dice", ink.icon, "sparkles", "moon"] as PixelIconName[]).map((name) => (
                  <PixelIcon key={name} name={name} />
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

const SHORT: Record<string, string> = { wizard: "Fimble", barbarian: "Korga", cleric: "Ilsa" };

/** An instant photo: the pixel icon of the class stands in for a portrait. */
export function Photo({ name, ink, icon, clip = false, className = "" }: { name: string; ink: string; icon?: string; clip?: boolean; className?: string }) {
  return (
    <figure className={`photo ${className}`} style={inkVars(ink)}>
      {clip && <Clip />}
      <div>
        <StickerIcon name={icon ?? CLASSES[ink].icon} />
      </div>
      <figcaption>{name}</figcaption>
    </figure>
  );
}

export function Clip({ style }: { style?: CSSProperties }) {
  return (
    <svg className="clip" viewBox="0 0 20 52" width="20" height="52" aria-hidden="true" style={style}>
      <path
        d="M5 16v24a5 5 0 0 0 10 0V9a6.500 6.500 0 0 0-13 0v31"
        transform="translate(1.500 2)"
        fill="none"
        stroke="var(--clip-shade)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M5 16v24a5 5 0 0 0 10 0V9a6.500 6.500 0 0 0-13 0v31"
        transform="translate(1.500 2)"
        fill="none"
        stroke="var(--clip)"
        strokeWidth="1.600"
        strokeLinecap="round"
      />
    </svg>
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
