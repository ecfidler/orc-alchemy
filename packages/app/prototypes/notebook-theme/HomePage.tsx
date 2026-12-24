// PROTOTYPE, throwaway: Home and Characters with the elements of the notebook look. The texts are the texts of the app today.
import { Button, type PixelIconName } from "@orc-alchemy/ui";
import { Potion } from "../../src/components/Potion.tsx";
import { useProtoState } from "../kit/index.ts";
import { Mixer, useMix } from "./Mixer.tsx";
import mugStain from "./mug-stain.svg?raw";
import { IconSticker, NotebookPage, Photo } from "./Page.tsx";
import { CLASSES, inkVars } from "./stationery.ts";

const PEOPLE = [
  { name: "Fimble Nackle", line: "Gnome · Wizard 5", ink: "wizard" },
  { name: "Ilsa Brightwater", line: "Cleric 9", ink: "cleric" },
  { name: "Korga Stormhide", line: "Human · Barbarian 5", ink: "barbarian" },
];

export function HomePage() {
  const mixer = useMix("notebook");
  const { mix } = mixer;
  return (
    <>
      <Mixer {...mixer} people={false} parts={["cut", "spiral", "strips", "photo", "stickers", "hand", "underline"]} />
      <NotebookPage mix={{ ...mix, on: mix.on.filter((part) => part !== "photo") }}>
        <div className="home">
          {/* biome-ignore lint/security/noDangerouslySetInnerHtml: our own SVG file, bundled at build time */}
          <span className="home-stain" aria-hidden="true" dangerouslySetInnerHTML={{ __html: mugStain }} />
          <section>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <Potion size={64} />
              <h1 aria-label="Alchemy 5e" className="pencil-line pb-2 text-[clamp(52px,10vw,84px)] leading-[.95] font-[560] tracking-[-0.02em]">
                Alchemy
                <small className="ml-1.5 align-[32px] font-sans text-[15px] font-semibold tracking-[0.1em] text-ink-muted">5E</small>
              </h1>
            </div>
            <p className="max-w-[34ch] text-[19px]">Build and play your D&amp;D 5e character sheets.</p>
            <div className="flex flex-wrap gap-2.5">
              <Button icon="plus" variant="solid" size="large">
                New character
              </Button>
              <Button icon="dice" size="large">
                Random character
              </Button>
              <Button icon="import" size="large">
                Import from Dungeon Master's Vault
              </Button>
            </div>
            <div className="index-card">
              {mix.on.includes("strips") && <span className="washi card-tape" aria-hidden="true" />}
              <ul aria-label="What Alchemy 5e does">
                <li>Build a character step by step, or roll a random one.</li>
                <li>Import your characters and content from Dungeon Master's Vault</li>
                <li>No account necessary. Export your characters at any time.</li>
              </ul>
            </div>
          </section>
          <aside>
            <div className="sticky blue">
              <b>Welcome to the Beta!</b>
              <p>Many features are in progress and on the way! A community hub for updates is on the way.</p>
              <p>For now, I would recommend creating a random character to take a look at the character sheet!</p>
            </div>
            <div className="sticky yellow">
              <p>
                Your saved characters and content here are stored only in your browser. Clearing the browser data deletes them, so export them regularly from
                the Characters page.
              </p>
            </div>
          </aside>
          <section className="home-recent">
            <h2 className="text-xl font-medium">Recent characters</h2>
            <ul>
              {PEOPLE.map((person, i) => (
                <li key={person.name} style={{ ...inkVars(person.ink), rotate: `${[-0.8, 0.6, -0.4][i]}deg` }}>
                  {mix.on.includes("strips") && <span className="washi" aria-hidden="true" />}
                  {mix.on.includes("photo") && <Photo name="" ink={person.ink} className="small-photo" />}
                  <span className="min-w-0">
                    <a href="#notebook" className="written text-[21px] leading-tight font-medium">
                      {person.name}
                    </a>
                    <span className="block text-[14.5px] text-ink-muted">{person.line}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </NotebookPage>
    </>
  );
}

const ALL = [
  ...PEOPLE,
  { name: "Maris Fenn", line: "Half-Elf · Bard 3", ink: "bard" },
  { name: "Oswin Tallow", line: "Human · Fighter 11", ink: "fighter" },
  { name: "Sable Quill", line: "Drow · Warlock 10", ink: "warlock" },
  { name: "Thistle Underbough", line: "Halfling · Druid 7", ink: "druid" },
  { name: "Tamsin Vey", line: "Tiefling · Artificer 3", ink: "pack" },
].sort((a, b) => a.name.localeCompare(b.name));

export function CharactersPage() {
  const mixer = useMix("notebook");
  const { mix } = mixer;
  const [form, setForm] = useProtoState<"rows" | "cards">("form", "rows");
  return (
    <>
      <Mixer {...mixer} people={false} parts={["cut", "spiral", "strips", "stickers", "photo", "hand", "underline"]} />
      <NotebookPage mix={{ ...mix, on: mix.on.filter((part) => part !== "photo") }} current="Characters">
        <h1 className="pencil-line justify-self-start pb-1 text-[28px] leading-[1.2] font-[560]" style={{ width: "fit-content" }}>
          Characters
        </h1>
        <div className="mt-4 mb-6 flex flex-wrap items-center gap-2.5">
          <Button icon="plus">New character</Button>
          <Button icon="dice">Random character</Button>
          <span className="mixer-inline">
            {(["rows", "cards"] as const).map((id) => (
              <button key={id} type="button" aria-pressed={form === id} onClick={() => setForm(id)}>
                {id === "rows" ? "Show as rows" : "Show as cards"}
              </button>
            ))}
          </span>
        </div>
        <ul className={`people ${form}`} aria-label="Characters">
          {ALL.map((person) => (
            <li key={person.name} style={inkVars(person.ink)}>
              {mix.on.includes("strips") && <span className="washi" aria-hidden="true" />}
              {form === "cards" && mix.on.includes("photo") && <Photo name="" ink={person.ink} className="small-photo" />}
              {(form === "rows" || !mix.on.includes("photo")) && mix.on.includes("stickers") && (
                <IconSticker icon={CLASSES[person.ink].icon as PixelIconName} ink={person.ink} size={46} tilt={person.name.length % 2 ? 5 : -6} />
              )}
              <span className="min-w-0 flex-1">
                <a href="#notebook" className="written text-[19px] leading-[1.3] font-medium">
                  {person.name}
                </a>
                <span className="block text-[14.5px] text-ink-muted">{person.line}</span>
              </span>
              <span className="people-actions">
                <Button variant="link" icon="download">
                  Export
                </Button>
                <Button variant="link" icon="trash">
                  Delete
                </Button>
              </span>
            </li>
          ))}
        </ul>
      </NotebookPage>
    </>
  );
}
