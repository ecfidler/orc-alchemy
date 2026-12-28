// PROTOTYPE, throwaway: the new sticker icons, and one of them on a character that has no class icon.

import { Button } from "@orc-alchemy/ui";
import { type CSSProperties, useEffect, useState } from "react";
import { useProtoState } from "../kit/index.ts";
import { DieLoader } from "./DieLoader.tsx";
import { Part, StickerPage } from "./Drawer.tsx";
import { DOODLES, NEW_ICONS, type NewIcon, ROUNDS, THINGS } from "./new-icons.ts";
import { IconSticker, NotebookPage, Photo } from "./Page.tsx";
import { PencilLoader } from "./PencilLoader.tsx";
import { StickerIcon } from "./StickerIcon.tsx";
import { CLASSES, inkVars, type Mix, PRESETS } from "./stationery.ts";

const MIX: Mix = { ...PRESETS.pencils, on: [], who: "wizard" };
const LOOKS = [
  ["sticker", "Stickers"],
  ["ink", "In ink"],
  ["small", "Real size"],
] as const;
type Look = (typeof LOOKS)[number][0];

export function NewIconsPage() {
  const [look, setLook] = useProtoState<Look>("look", "sticker");
  const [round, setRound] = useProtoState<1 | 2 | 3>("arcana-round", 3);
  const [picked, setPicked] = useProtoState("icon", "death");
  const [ink, setInk] = useProtoState("ink", NEW_ICONS.death.ink);
  const grid = (icons: NewIcon[]) => (
    <ul className="icon-grid" data-look={look}>
      {icons.map((icon) => (
        <li key={icon.id}>
          <button
            type="button"
            aria-pressed={picked === icon.id}
            onClick={() => {
              setPicked(icon.id);
              setInk(icon.ink);
            }}
          >
            {look === "sticker" ? (
              <IconSticker icon={icon.id} ink={icon.ink} size={72} tilt={(icon.id.length % 5) * 3 - 6} />
            ) : (
              <span className="icon-plain">
                <StickerIcon name={icon.id} />
              </span>
            )}
            <span className="icon-name">
              {icon.number && <small>{icon.number}</small>}
              {icon.name}
            </span>
            {icon.about && <span className="icon-about">{icon.about}</span>}
          </button>
        </li>
      ))}
    </ul>
  );
  return (
    <NotebookPage mix={MIX}>
      <div className="drawer">
        <div className="part wide">
          <span className="mixer-inline icon-looks">
            {LOOKS.map(([id, text]) => (
              <button key={id} type="button" aria-pressed={look === id} onClick={() => setLook(id)}>
                {text}
              </button>
            ))}
          </span>
        </div>
        <Part
          wide
          title="Major arcana"
          job="One icon for each of the 22 cards. Round 3 is simpler: a drawing of 14 by 14 pixels, with the edge and the shadow of the app icons."
        >
          <span className="mixer-inline icon-looks">
            {([3, 2, 1] as const).map((id) => (
              <button key={id} type="button" aria-pressed={round === id} onClick={() => setRound(id)}>
                Round {id}
              </button>
            ))}
          </span>
          {grid(ROUNDS[round])}
        </Part>
        <Part wide title="Things and creatures" job="For a homebrew class, or for a player who wants something other than the class icon.">
          {grid(THINGS)}
        </Part>
        <Part wide title="For the margin doodles" job="New in the second round: things that a character carries, and one for each kind of race.">
          {grid(DOODLES)}
        </Part>
        <Part
          wide
          title="On a character"
          job="Click an icon above, then choose its color. This is how it looks for a class from a pack, which has no icon today."
        >
          <div className="icon-try">
            <Photo name="Tamsin" ink={ink} icon={picked} taped className="-rotate-2" />
            <div className="icon-try-side">
              <fieldset className="swatches">
                <legend>{NEW_ICONS[picked].name}</legend>
                {Object.entries(CLASSES).map(([key, color]) => (
                  <button
                    key={key}
                    type="button"
                    aria-label={`Color of the ${color.name} tape`}
                    aria-pressed={ink === key}
                    style={{ "--swatch": color.bg, "--dot": color.deep } as CSSProperties}
                    onClick={() => setInk(key)}
                  />
                ))}
              </fieldset>
              <ul className="people rows">
                <li style={inkVars(ink)}>
                  <span className="washi" aria-hidden="true" />
                  <IconSticker icon={picked} ink={ink} size={48} tilt={5} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[19px] leading-tight font-medium">Tamsin Vey</span>
                    <span className="block text-[14.5px] text-ink-muted">Tiefling · Artificer 3</span>
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </Part>
        <StickerPage chosen={[picked, ink]} />
      </div>
    </NotebookPage>
  );
}

const PROGRESS = [0, 6, 14, 19, 31, 38, 52, 60, 63, 78, 86, 94, 100];

export function LoadingPage() {
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (step >= PROGRESS.length - 1) return;
    const timer = setTimeout(() => setStep(step + 1), 380);
    return () => clearTimeout(timer);
  }, [step]);
  return (
    <NotebookPage mix={MIX}>
      <div className="drawer">
        <Part wide title="A page that loads" job="The pencil draws its line again and again, because the app does not know how long the wait is.">
          <div className="loading-page">
            <PencilLoader travel={48} scale={4} />
            <span>Loading…</span>
          </div>
        </Part>
        <Part wide title="A random character" job="The die hops, turns, and lands on the next face: 1 in the middle, 2 on the diagonal, then 3.">
          <div className="loading-page">
            <DieLoader scale={4} label="Rolling a random character" />
            <span>Rolling a random character</span>
          </div>
        </Part>
        <Part title="A bar with real progress" job="For a wait with known steps, such as the import of a large pack. The pencil stops at the end of the line.">
          <div className="grid gap-3">
            <PencilLoader travel={120} scale={2} value={PROGRESS[step]} label="Importing" />
            <span className="font-sans text-[14px] text-ink-muted tabular-nums">{PROGRESS[step]}%</span>
            <Button className="justify-self-start" onClick={() => setStep(0)}>
              Play again
            </Button>
          </div>
        </Part>
        <Part title="At icon size" job="The last frame is the pencil icon as it is today. This one fits beside a line of text.">
          <span className="inline-flex items-end gap-2.5 font-sans text-[15px]">
            <PencilLoader />
            Saving
          </span>
          <span className="inline-flex items-end gap-3 text-[19px]">
            <PencilLoader scale={2} />
            Saving
          </span>
          <span className="inline-flex items-end gap-2.5 font-sans text-[15px]">
            <DieLoader />
            Rolling
          </span>
        </Part>
      </div>
    </NotebookPage>
  );
}
