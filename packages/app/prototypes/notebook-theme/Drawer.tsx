// PROTOTYPE, throwaway: the drawer. Each element alone, large, with the one job that it would have in the app.
import { Button, PixelIcon, type PixelIconName, TabRow } from "@orc-alchemy/ui";
import { type CSSProperties, type PointerEvent, type ReactNode, useRef, useState } from "react";
import { EngineGate } from "../../src/engine/EngineGate.tsx";
import { sheetOf } from "../../src/engine/sheet.ts";
import { useProtoState } from "../kit/index.ts";
import { DieLoader } from "./DieLoader.tsx";
import { doodlesFor } from "./doodles.ts";
import { IconSticker, NotebookPage } from "./Page.tsx";
import { PencilLoader } from "./PencilLoader.tsx";
import { PEOPLE_BY_KEY, playedOf } from "./people.ts";
import { StickerIcon } from "./StickerIcon.tsx";
import { ABILITY_INK, CLASSES, DAMAGE, inkVars, type Mix, PRESETS, TABS, type Tabs } from "./stationery.ts";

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
          job="The color of a character. It starts as the tape of the class, or kraft tape for a class from a pack, and the player can pick another one."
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

        <Stickers />

        <EngineGate>
          <DoodleList />
        </EngineGate>

        <TabLooks />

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

/** Each sample character with its doodles, and the fact that gave each one. */
function DoodleList() {
  return (
    <Part
      wide
      title="Margin doodles"
      job="Left out of your mix for now. Drawn from the sheet: one each from the best weapon, the race, the subclass, a prepared spell, a tool or gear, and the background. They change when the character does, and a character with few choices has few doodles."
    >
      <ul className="doodle-list">
        {Object.entries(PEOPLE_BY_KEY).map(([key, person]) => (
          <li key={key}>
            <span>
              <b>{person.name}</b>
              {person.label}
            </span>
            <ul>
              {doodlesFor(sheetOf(playedOf(key)), CLASSES[key].icon).map(({ icon, from, source }) => (
                <li key={icon}>
                  <StickerIcon name={icon} />
                  {from}
                  <small>{source}</small>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </Part>
  );
}

const TAB_NAMES = ["All", "Wizard", "Race", "Background"];
const TAB_JOBS: Record<Tabs, string> = {
  today: "The ink line of the app.",
  tape: "The names stay as today, and a thin strip of the character's tape marks the open one.",
  paper: "Only paper. The open tab is part of the page, and the others are behind it.",
  flags: "Page markers, as the tabs in the margin of the app, with a color for each tab.",
};

function TabLooks() {
  const [open, setOpen] = useState("All");
  return (
    <Part wide title="Tabs" job="Three new looks for the tabs of Features & traits, next to the one of today. The Tabs list on a sheet switches between them.">
      <div className="tab-looks" style={inkVars("wizard")}>
        {TABS.map(([look, label]) => (
          <div key={look} className="nb" data-tabs={look}>
            <b>{label}</b>
            <p>{TAB_JOBS[look]}</p>
            <TabRow label={label} value={open} onChange={setOpen} tabs={TAB_NAMES.map((name) => ({ id: name, label: name }))} panelId={`tabs-${look}`} />
            <div id={`tabs-${look}`} role="tabpanel" aria-label={open} />
          </div>
        ))}
      </div>
    </Part>
  );
}

type Placed = { id: number; icon: string; ink: string; x: number; y: number; tilt: number };
const FIRST: Placed[] = [
  { id: 1, icon: "star", ink: "cleric", x: 16, y: 32, tilt: -10 },
  { id: 2, icon: "dice", ink: "wizard", x: 46, y: 58, tilt: 8 },
  { id: 3, icon: "leaf", ink: "druid", x: 76, y: 30, tilt: 14 },
];

const STATES = ["Poisoned", "Frightened", "Prone", "Blinded", "Charmed", "Paralyzed", "Exhaustion", "Concentrating: Bless"];

function Stickers() {
  return (
    <Part
      wide
      title="Stickers"
      job="A state that you put on and peel off: a condition, inspiration and each proficiency as a gold star, the class of a character. A player cannot put other stickers on a sheet."
    >
      <div className="sticker-samples">
        {STATES.map((name, i) => (
          <span key={name} className="sticker" data-token={name.toLowerCase().replace(/[^a-z]+/g, "-")} style={{ rotate: `${i % 2 ? 1.6 : -1.8}deg` }}>
            {name}
          </span>
        ))}
        <span className="star" style={{ width: 44, height: 44 }} />
        <IconSticker icon="book" ink="wizard" size={48} />
      </div>
    </Part>
  );
}

/** A page to try a new icon on, for the "New icons" variant. A drag moves a sticker, and the arrow keys do the same. */
export function StickerPage({ chosen }: { chosen: [string, string] }) {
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
    <Part wide title="On a page" job="Add the icon that you chose, in the color that you chose. Drag it, turn it, or peel it off.">
      <Button icon="plus" onClick={() => add(chosen)}>
        Add this sticker
      </Button>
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
            {face(sticker.icon, sticker.ink, 72)}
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
      job="A pencil that draws a line while the app loads, and a die that rolls 1, 2 and 3. A sticker lands with a small slap, and tape peels off a note that you close. With reduced motion on, nothing here moves."
    >
      <div key={run} className="motion">
        <div>
          <PencilLoader travel={60} scale={2} />
          <small>Loading a page</small>
        </div>
        <div>
          <DieLoader scale={2} />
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
