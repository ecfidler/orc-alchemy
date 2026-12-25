// The 2024 rules preview page (ORC-238): a golden 2024 character on the sheet, at one
// of its checked levels. The page shows only while the 2024 rules preview is
// on in this browser: Preferences, Experimental (ORC-308). The route loads
// this page in its own chunk, so the app loads no 2024 code for users.

import { ButtonLink } from "@orc-alchemy/ui";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { DEV_2024_CHARACTERS, loadDevSheet } from "../engine/dev-2024.ts";
import { loadEngine2014 } from "../engine/engine-2014.ts";
import type { Sheet } from "../engine/sheet.ts";
import { usePreview2024 } from "../state/preview-2024.ts";
import { UNNAMED } from "./CharacterList.tsx";
import { CharacterSheet } from "./CharacterSheet.tsx";
import { PageNotFound } from "./NotFound.tsx";
import { usePageTitle } from "./page-title.ts";

export function Dev2024Sheet() {
  const [params] = useSearchParams();
  const index = Math.max(
    0,
    DEV_2024_CHARACTERS.findIndex((c) => c.name === params.get("character")),
  );
  const character = DEV_2024_CHARACTERS[index];
  const asked = Number(params.get("level"));
  const level = character.levels.includes(asked) ? asked : character.levels[character.levels.length - 1];
  // The sheet, with the character and the level that it was built for.
  const [built, setBuilt] = useState<{ index: number; level: number; sheet: Sheet } | null>(null);
  const sheet = built?.sheet ?? null;
  const [failed, setFailed] = useState<string | null>(null);
  const [on] = usePreview2024();
  // The name of the character, the h1 of the sheet, is the tab title (ORC-512), once the sheet of this address is built.
  const ofAddress = built !== null && built.index === index && built.level === level ? built.sheet : null;
  usePageTitle(on && ofAddress !== null ? (ofAddress.name ?? UNNAMED) : undefined);

  useEffect(() => {
    // Without the preview, the browser loads no 2024 engine.
    if (!on) return;
    let current = true;
    setBuilt(null);
    setFailed(null);
    // The boxes of the sheet read the spells and the coins of the 2014 engine, and this page is not below EngineGate.
    Promise.all([loadDevSheet(index, level), loadEngine2014()]).then(
      ([sheet]) => current && setBuilt({ index, level, sheet }),
      (error: unknown) => current && setFailed(String(error)),
    );
    return () => {
      current = false;
    };
  }, [index, level, on]);

  if (!on) return <PageNotFound />;
  const href = (name: string, n: number) => `?${new URLSearchParams({ character: name, level: String(n) })}`;
  return (
    <>
      <p className="mb-2 text-sm text-ink-muted">2024 rules preview</p>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        {DEV_2024_CHARACTERS.map((c, i) => (
          <ButtonLink key={c.name} variant={i === index ? "solid" : "ghost"} render={<Link to={href(c.name, c.levels[c.levels.length - 1])} />}>
            {c.name}
          </ButtonLink>
        ))}
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {character.levels.map((n) => (
          <ButtonLink key={n} variant={n === level ? "solid" : "ghost"} render={<Link to={href(character.name, n)} />}>
            Level {n}
          </ButtonLink>
        ))}
      </div>
      {failed !== null && <p role="alert">{failed}</p>}
      {sheet === null ? failed === null && <p role="status">Loading the 2024 rules engine…</p> : <CharacterSheet sheet={sheet} edition="2024" />}
    </>
  );
}
