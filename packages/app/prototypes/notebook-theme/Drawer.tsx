// PROTOTYPE, throwaway: the drawer. Each element alone, large, with the one job that it would have in the app.
import { Button, PixelIcon, type PixelIconName } from "@orc-alchemy/ui";
import { type CSSProperties, type PointerEvent, type ReactNode, useRef, useState } from "react";
import { useProtoState } from "../kit/index.ts";
import { Clip, IconSticker, NotebookPage, Photo } from "./Page.tsx";
import { PencilLoader } from "./PencilLoader.tsx";
import { ABILITY_INK, CLASSES, DAMAGE, inkVars, type Mix, PRESETS } from "./stationery.ts";

const MIX: Mix = { ...PRESETS.pencils, on: ["damage", "scribble"], who: "wizard" };

export function Part({ title, job, wide = false, children }: { title: string; job: ReactNode; wide?: boolean; children: ReactNode }) {
  return (
    <section className={wide ? "part wide" : "part"}>
      <h2>{title}</h2>
      <p>{job}</p>
      <div className="part-show">{children}</div>
    </section>
  );
}

export function Drawer() {
  return (
    <NotebookPage mix={MIX}>
      <div className="drawer">
        <Part
          wide
          title="Washi tape"
          job="Names a class. One pattern for each class, the same on the sheet, in the character list and in the builder. A class from a pack gets kraft tape."
        >
          <ul className="rolls">
            {Object.entries(CLASSES).map(([key, ink]) => (
              <li key={key} style={inkVars(key)}>
                <span className="washi" />
                <span>
                  <PixelIcon name={ink.icon as PixelIconName} />
                  {ink.name}
                </span>
              </li>
            ))}
          </ul>
        </Part>

        <StickerPage />

        <Part
          title="Paperclip"
          job="Marks something that is attached and can come off: a portrait, a homebrew pack on a character, the spell that you concentrate on."
        >
          <div className="clip-row">
            <Photo name="Ilsa" ink="cleric" clip className="-rotate-2" />
            <div className="index-card clipped">
              <Clip style={{ left: "auto", right: 22 }} />
              <b>Bless</b>
              <span>Concentration, up to 1 minute</span>
            </div>
          </div>
        </Part>

        <Part
          title="Sticky notes"
          job="These have their jobs already: yellow asks you to act, blue tells, red failed. More of them can be real notes, on Home first."
        >
          <div className="notes-row">
            <div className="sticky yellow">Choose 2 skills</div>
            <div className="sticky blue">Long rest finished.</div>
            <div className="sticky red">Save failed</div>
          </div>
        </Part>

        <Marks />
        <Stamps />

        <Part
          title="Colored words"
          job="Color for the words that a player looks for in a long text. Only magical damage has a color, so slashing and piercing stay in ink."
        >
          <p className="words">
            A flask of alchemist's fire deals 1d4 fire damage. A frost giant deals cold damage, and a lich deals necrotic damage. A dagger deals piercing
            damage.
          </p>
          <ul className="word-list">
            {Object.keys(DAMAGE).map((type) => (
              <li key={type}>{type[0].toUpperCase() + type.slice(1)}</li>
            ))}
          </ul>
        </Part>

        <Part title="Ability colors" job="Joins a skill to its ability without reading the tag. Six pencils, none of them the red of an error.">
          <ul className="pencils">
            {Object.entries(ABILITY_INK).map(([ability, [light, dark]]) => (
              <li key={ability} style={{ "--l": light, "--d": dark } as CSSProperties}>
                <span aria-hidden="true" />
                {ability.toUpperCase()}
              </li>
            ))}
          </ul>
        </Part>

        <Part title="Torn page" job="For a page that is not there: Not found, a character that was deleted, an empty list.">
          <div className="torn-wrap">
            <div className="torn">
              <b>Page not found</b>
              <span>The page was torn out, or the address is wrong.</span>
            </div>
          </div>
        </Part>

        <Part title="Handwriting" job="Only for what the player wrote: the name, the hit points now, and the notes. All that the form prints stays in type.">
          <div className="form-line">
            <span className="hand-sample">Korga Stormhide</span>
            <small>Character name</small>
            <span className="hand-sample">Owes 15 gp to the ferryman. Do not go back to Millbrook!</span>
            <small>Notes</small>
          </div>
        </Part>

        <Motion />
      </div>
    </NotebookPage>
  );
}

type Placed = { id: number; icon: string; ink: string; x: number; y: number; tilt: number };
const STICKER_CHOICES: [string, string][] = [
  ["star", "cleric"],
  ["dice", "wizard"],
  ["helmet", "fighter"],
  ["leaf", "druid"],
  ["dagger", "rogue"],
  ["note", "bard"],
  ["sparkles", "sorcerer"],
  ["moon", "warlock"],
  ["potion", "sorcerer"],
  ["magnifier", "paladin"],
  ["question", "wizard"],
  ["exclamation", "barbarian"],
  ["skull", "rogue"],
  ["cat", "rogue"],
  ["mushroom", "barbarian"],
  ["death", "rogue"],
  ["world", "druid"],
];
const FIRST: Placed[] = [
  { id: 1, icon: "star", ink: "cleric", x: 16, y: 32, tilt: -10 },
  { id: 2, icon: "dice", ink: "wizard", x: 46, y: 58, tilt: 8 },
  { id: 3, icon: "leaf", ink: "druid", x: 76, y: 30, tilt: 14 },
];

/** The novelty: stickers that the player puts where they like. A drag moves one, and the arrow keys do the same. */
export function StickerPage({ chosen }: { chosen?: [string, string] }) {
  const [placed, setPlaced] = useProtoState("placed", FIRST);
  const [picked, setPicked] = useProtoState<number | null>("picked", null);
  const page = useRef<HTMLDivElement>(null);
  const move = (id: number, change: (sticker: Placed) => Partial<Placed>) =>
    setPlaced((all) => all.map((sticker) => (sticker.id === id ? { ...sticker, ...change(sticker) } : sticker)));
  const clamp = (value: number) => Math.max(5, Math.min(95, value));
  const drag = (id: number) => (event: PointerEvent<HTMLButtonElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId) || !page.current) return;
    const box = page.current.getBoundingClientRect();
    move(id, () => ({ x: clamp(((event.clientX - box.left) / box.width) * 100), y: clamp(((event.clientY - box.top) / box.height) * 100) }));
  };
  const add = ([icon, ink]: [string, string]) => {
    const id = Math.max(0, ...placed.map((sticker) => sticker.id)) + 1;
    setPlaced([...placed, { id, icon, ink, x: 20 + ((id * 23) % 62), y: 25 + ((id * 31) % 52), tilt: ((id * 17) % 30) - 15 }]);
    setPicked(id);
  };
  const face = (icon: string, ink: string, size: number) =>
    icon === "star" ? <span className="star" style={{ width: size, height: size }} /> : <IconSticker icon={icon} ink={ink} size={size} tilt={0} />;
  return (
    <Part
      wide
      title={chosen ? "On a page" : "Stickers"}
      job={
        chosen
          ? "Add the icon that you chose, in the color that you chose. Drag it, turn it, or peel it off."
          : "A state that you put on and peel off: a condition, inspiration as a gold star, the class of a character. The page below is the novelty: stickers that a player puts on their own sheet."
      }
    >
      {chosen ? (
        <Button icon="plus" onClick={() => add(chosen)}>
          Add this sticker
        </Button>
      ) : (
        <>
          <div className="sticker-samples">
            {["Poisoned", "Frightened", "Prone", "Blinded", "Charmed", "Paralyzed", "Exhaustion", "Concentrating: Bless"].map((name, i) => (
              <span key={name} className="sticker" data-token={name.toLowerCase().replace(/[^a-z]+/g, "-")} style={{ rotate: `${i % 2 ? 1.6 : -1.8}deg` }}>
                {name}
              </span>
            ))}
          </div>
          <div className="sticker-tray">
            {STICKER_CHOICES.map((choice) => (
              <button key={choice[0]} type="button" aria-label={`Add a ${choice[0]} sticker`} onClick={() => add(choice)}>
                {face(choice[0], choice[1], 44)}
              </button>
            ))}
          </div>
        </>
      )}
      <div ref={page} className="sticker-page">
        {placed.map((sticker) => (
          <button
            key={sticker.id}
            type="button"
            className="placed"
            aria-label={`${sticker.icon} sticker`}
            aria-pressed={picked === sticker.id}
            style={{ left: `${sticker.x}%`, top: `${sticker.y}%`, rotate: `${sticker.tilt}deg` }}
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              setPicked(sticker.id);
            }}
            onPointerMove={drag(sticker.id)}
            onKeyDown={(event) => {
              const step = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -4], ArrowDown: [0, 4] }[event.key];
              if (!step) return;
              event.preventDefault();
              setPicked(sticker.id);
              move(sticker.id, (now) => ({ x: clamp(now.x + step[0]), y: clamp(now.y + step[1]) }));
            }}
          >
            {face(sticker.icon, sticker.ink, 68)}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button disabled={picked === null} onClick={() => picked !== null && move(picked, (now) => ({ tilt: now.tilt + 15 }))}>
          Turn
        </Button>
        <Button
          icon="trash"
          disabled={picked === null}
          onClick={() => {
            setPlaced(placed.filter((sticker) => sticker.id !== picked));
            setPicked(null);
          }}
        >
          Peel off
        </Button>
        {!chosen && <span className="text-[15px] text-ink-muted">Click a sticker to add it, then drag it.</span>}
      </div>
    </Part>
  );
}

function Marks() {
  const [spent, setSpent] = useProtoState("spent", 2);
  return (
    <Part title="Pencil marks" job="Shows what the player did on the printed form: a slot crossed out, a value circled, a line highlighted.">
      <div className="marks" style={inkVars("wizard")}>
        <span className="ui-slot-circles mark-slots">
          {[1, 2, 3, 4].map((n) => (
            <button
              key={n}
              type="button"
              aria-label={`Slot ${n}`}
              aria-pressed={n <= spent}
              data-marked={n <= spent ? "" : undefined}
              className="ui-slot-circle"
              onClick={() => setSpent(n <= spent ? n - 1 : n)}
            />
          ))}
        </span>
        <span className="circled">
          15
          <svg viewBox="0 0 80 50" aria-hidden="true">
            <path d="M52 6C28 0 6 10 5 26s22 21 42 18 30-17 26-28S46 3 26 9" fill="none" stroke="var(--pencil)" strokeWidth="2.400" strokeLinecap="round" />
          </svg>
        </span>
        <span className="swipe">+6 Arcana</span>
        <span className="pencil-head">Spells</span>
      </div>
    </Part>
  );
}

function Stamps() {
  const [stamp, setStamp] = useState<{ text: string; key: number }>({ text: "Long rest", key: 0 });
  const press = (text: string) => setStamp((now) => ({ text, key: now.key + 1 }));
  return (
    <Part
      title="Rubber stamp"
      job="Something final, or where a thing comes from: Dead, Stable, a rest that finished, SRD or homebrew. Press a button to stamp the card."
    >
      <div className="index-card stamp-card">
        <span key={stamp.key} className="stamp" data-tone={stamp.text}>
          {stamp.text}
        </span>
      </div>
      <div className="flex flex-wrap gap-2">
        {["Long rest", "Stable", "Dead", "Homebrew", "Level 6"].map((text) => (
          <Button key={text} size="small" onClick={() => press(text)}>
            {text}
          </Button>
        ))}
      </div>
    </Part>
  );
}

function Motion() {
  const [run, setRun] = useState(0);
  return (
    <Part
      wide
      title="Loading and motion"
      job="A pencil that draws a line while the app loads, and a die that counts its pips. A sticker lands with a small slap, and tape peels off a note that you close. With reduced motion on, nothing here moves."
    >
      <div key={run} className="motion">
        <div>
          <PencilLoader travel={60} scale={2} />
          <small>Loading a page</small>
        </div>
        <div>
          <span className="die" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <small>Rolling a random character</small>
        </div>
        <div>
          <span className="sticker slap" data-token="poisoned">
            Poisoned
          </span>
          <small>Adding a condition</small>
        </div>
        <div>
          <span className="peel" style={inkVars("sorcerer")}>
            <span className="washi" />
          </span>
          <small>Closing a note</small>
        </div>
      </div>
      <Button onClick={() => setRun(run + 1)}>Play again</Button>
    </Part>
  );
}
