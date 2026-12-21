import { Button, ButtonLink } from "@orc-alchemy/ui";
import { Link } from "react-router";
import mugStain from "../assets/mug-stain.svg?raw";
import { raceAndClasses, useCreateCharacter, useSummaries } from "./character-hooks.ts";
import { Potion } from "./Potion.tsx";

/** The Home page at `/` (ORC-150, variant C): one column, with the mug stain behind it. */
export function Home() {
  const { create, error } = useCreateCharacter();
  return (
    <div className="relative">
      {/* The stain is behind the content and takes no clicks, so it never blocks a control. */}
      <span
        data-testid="mug-stain"
        aria-hidden="true"
        className="pointer-events-none absolute top-[250px] left-[min(470px,calc(100%-160px))] z-0 size-[240px] opacity-(--stain-op) [&>svg]:block [&>svg]:size-full [&>svg]:overflow-visible"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: mugStain is an SVG file of the app, imported as text, not user content.
        dangerouslySetInnerHTML={{ __html: mugStain }}
      />
      <section className="relative z-1 grid max-w-[640px] justify-items-start gap-[22px] pt-[18px]">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <Potion size={64} />
          <h1 aria-label="Alchemy 5e" className="text-[clamp(52px,10vw,84px)] leading-[.95] font-[560] tracking-[-0.02em]">
            Alchemy
            <small className="ml-1.5 align-[32px] font-sans text-[15px] font-semibold tracking-[0.1em] text-ink-muted">5E</small>
          </h1>
        </div>
        <p className="max-w-[34ch] text-[19px]">Build and play your D&amp;D 5e character sheets.</p>
        <div className="flex flex-wrap gap-2.5">
          <Button icon="plus" onClick={() => create(false)} variant="solid" size="large">
            New character
          </Button>
          <Button icon="dice" onClick={() => create(true)} size="large">
            Random character
          </Button>
          <ButtonLink size="large" icon="import" render={<Link to="/import/dmv" />}>
            Import from Dungeon Master's Vault
          </ButtonLink>
        </div>
        {error && <p role="alert">{error}</p>}
        <ul aria-label="What Alchemy 5e does" className="grid gap-1.5 text-[15px]">
          {[
            "Build a character step by step, or roll a random one.",
            "Import your characters and content from Dungeon Master's Vault",
            "No account necessary. Export your characters at any time.",
          ].map((fact) => (
            <li
              key={fact}
              className="grid grid-cols-[16px_minmax(0,1fr)] items-baseline gap-2 before:size-[9px] before:translate-y-px before:border-[1.5px] before:border-ink before:content-['']"
            >
              {fact}
            </li>
          ))}
        </ul>
        <p className="max-w-[34ch] text-[19px]">Welcome to the Beta!</p>
        <ul aria-label="Beta information" className="grid gap-1.5 text-[15px]">
          {[
            "Many features are in progress and on the way!",
            "A community hub for updates is on the way.",
            "Your saved characters and content here are stored only in your browser. Clearing the browser data deletes them, so export them regularly from the Characters page.",
            "For now, I would recommend creating a random character to take a look at the character sheet!",
          ].map((fact) => (
            <li
              key={fact}
              className="grid grid-cols-[16px_minmax(0,1fr)] items-baseline gap-2 before:size-[9px] before:translate-y-px before:border-[1.5px] before:border-ink before:content-['']"
            >
              {fact}
            </li>
          ))}
        </ul>
        <RecentCharacters />
      </section>
    </div>
  );
}

/** The three most recently changed characters. */
function RecentCharacters() {
  const { summaries, error, retry } = useSummaries();

  return (
    <div className="mt-2 grid w-full min-w-0 gap-2.5">
      <h2 className="text-xl font-medium">Recent characters</h2>
      {error ? (
        <div>
          <p role="alert">{error}</p>
          <Button onClick={retry} variant="link">
            Try again
          </Button>
        </div>
      ) : summaries === null ? (
        <p role="status">Loading characters…</p>
      ) : summaries.length === 0 ? (
        <p className="border-[1.5px] border-dashed border-rule-strong p-[18px] text-[15px] text-ink-muted">Characters you make or import show here.</p>
      ) : (
        <>
          <ul aria-label="Recent characters" className="border-t-[1.5px] border-rule-strong">
            {[...summaries]
              .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
              .slice(0, 3)
              .map((summary) => {
                const name = summary.name ?? "Unnamed character";
                return (
                  <li key={summary.id} aria-label={name} className="grid gap-0.5 border-b border-rule px-0.5 py-2.5">
                    <Link to={`/sheet/${summary.id}`} className="text-[19px] font-medium">
                      {name}
                    </Link>
                    <span className="text-[14.5px] text-ink-muted">{raceAndClasses(summary)}</span>
                  </li>
                );
              })}
          </ul>
          <Link to="/characters" className="font-sans text-[13px] font-semibold">
            All characters ({summaries.length})
          </Link>
        </>
      )}
    </div>
  );
}
