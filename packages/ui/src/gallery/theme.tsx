// The theme sections of the gallery (ORC-417): the role tokens, the type and the icons.
import { useState } from "react";
import { Button } from "../Button.tsx";
import { LockIcon, PIXEL_ICON_NAMES, PixelIcon, type PixelIconName, STICKER_ICON_NAMES } from "../Icon.tsx";
import { Sticker } from "../Sticker.tsx";
import { ACCENT_COLORS, type AccentColor } from "../tape-style.ts";
import { Example, Examples, type GallerySection } from "./parts.tsx";

/** The role tokens of `theme.css`, in its order. `gallery.test.tsx` keeps the list the same as the file. */
export const ROLE_TOKENS = [
  "paper",
  "paper-raised",
  "ink",
  "ink-muted",
  "rule",
  "rule-strong",
  "danger",
  "success",
  "info",
  "warning",
  "caution",
  "note",
  "note-red",
  "note-blue",
  "note-ink",
  "note-ink-muted",
  "note-shadow",
  "note-edge",
  "margin-rule",
  "flag-yellow",
  "flag-blue",
  "flag-green",
  "flag-orange",
  "flag-purple",
  "flag-ink",
  "stain",
  "stain-wash",
  "desk",
  "dots",
  "panel",
  "bubble",
] as const;

function TokenSwatches() {
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(132px,1fr))] gap-3">
      {ROLE_TOKENS.map((token) => (
        <li key={token}>
          <div className="h-12 border border-rule-strong" style={{ background: `var(--${token})` }} />
          <code className="font-sans text-[12px]">--{token}</code>
        </li>
      ))}
    </ul>
  );
}

function TypeSamples() {
  return (
    <Examples stack>
      <Example label="Page title: Newsreader 28px, weight 560">
        <p className="text-[28px] leading-[1.2] font-[560]">The quick brown fox</p>
      </Example>
      <Example label="Body: Newsreader 17px, weight 450">
        <p className="max-w-prose">The quick brown fox jumps over the lazy dog. Numbers are tabular lining digits: 0123456789.</p>
      </Example>
      <Example label="Muted text">
        <p className="text-sm text-ink-muted">A line of help text below a control.</p>
      </Example>
      <Example label="Label: Inter 10.5px, uppercase">
        <p className="font-sans text-[10.5px] tracking-[0.08em] text-ink-muted uppercase">A label</p>
      </Example>
      <Example label="Link">
        <a href="#type" className="underline">
          A link in a line of text
        </a>
      </Example>
    </Examples>
  );
}

const CONTROL_ICON_NAMES = PIXEL_ICON_NAMES.filter((name) => !(STICKER_ICON_NAMES as readonly PixelIconName[]).includes(name));
const COLORS = Object.keys(ACCENT_COLORS) as AccentColor[];

function Icons() {
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(132px,1fr))] gap-3">
      {CONTROL_ICON_NAMES.map((name) => (
        <li key={name} className="flex items-center gap-2 font-sans text-[12px]">
          <PixelIcon name={name} className="shrink-0" />
          {name}
        </li>
      ))}
      <li className="flex items-center gap-2 font-sans text-[12px]">
        <LockIcon className="shrink-0" />
        LockIcon
      </li>
    </ul>
  );
}

/** Each icon in ink and as a sticker. */
function StickerIcons() {
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(168px,1fr))] gap-3">
      {STICKER_ICON_NAMES.map((name, i) => (
        <li key={name} className="flex items-center gap-2 font-sans text-[12px]">
          <PixelIcon name={name} className="ui-icon-alone" />
          <Sticker icon={name} color={COLORS[i % COLORS.length]} />
          {name}
        </li>
      ))}
    </ul>
  );
}

function Stickers() {
  const [shown, setShown] = useState(false);
  return (
    <Examples stack>
      <Example label="24px, 48px and 72px">
        <div className="flex items-center gap-4">
          {([24, 48, 72] as const).map((size) => (
            <Sticker key={size} icon="leaf" color="green" size={size} />
          ))}
        </div>
      </Example>
      <Example label="The accent colors">
        <div className="flex flex-wrap gap-3">
          {COLORS.map((color) => (
            <Sticker key={color} icon="potion" color={color} />
          ))}
        </div>
      </Example>
      <Example label="Turned by 7 degrees">
        <Sticker icon="book" color="blue" turn={7} />
      </Example>
      <Example label="The slap of a new sticker">
        <div className="flex h-12 items-center gap-4">
          <Button onClick={() => setShown(!shown)}>{shown ? "Remove the sticker" : "Add a sticker"}</Button>
          {shown && <Sticker icon="star-card" color="yellow" turn={-8} className="ui-slap" />}
        </div>
      </Example>
    </Examples>
  );
}

export const THEME_SECTIONS: readonly GallerySection[] = [
  { id: "tokens", title: "Role tokens", shows: [], Body: TokenSwatches },
  { id: "type", title: "Type", shows: [], Body: TypeSamples },
  { id: "icons", title: "Icons", shows: ["PixelIcon", "LockIcon"], Body: Icons },
  { id: "sticker-icons", title: "Sticker icons", shows: [], Body: StickerIcons },
  { id: "sticker", title: "Sticker", shows: ["Sticker"], Body: Stickers },
];
