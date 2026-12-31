import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { STANDARD_SCORES } from "../engine/abilities.ts";
import { NAME_STEP, stepHash } from "../engine/builder.ts";
import { optionsOf } from "../engine/character-2014.ts";
import { engine2014, loadEngine2014 } from "../engine/engine-2014.ts";
import { prepareToLimit } from "../engine/random-prepare.ts";
import { classStyle, type SheetStyle } from "../engine/sheet-style.ts";
import { addCharacter, refreshSummaries } from "../state/character.ts";
import { restorePacks, useHomebrew } from "../state/homebrew.ts";
import { type CharacterSummary, firstClassKey, listSummaries, useSummariesVersion } from "../storage/characters.ts";

/** A seed of autofill: a 32-bit integer. */
const randomSeed = () => Math.floor(Math.random() * 2 ** 32);

/**
 * Stores a new character and opens it in the builder, on the Name step with
 * the focus in the name field (ORC-342). A new character has the standard ability
 * scores and no other choice. A
 * random one is a new character that autofill
 * completes, with no name, and with its spells prepared (prepareToLimit).
 * Loads the engine on demand.
 */
export function useCreateCharacter() {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  async function create(random: boolean) {
    setError(null);
    try {
      await loadEngine2014();
      await restorePacks(); // so its summary builds with the stored packs
      const { content } = useHomebrew.getState();
      // A random character also prepares its spells up to the limit of each class (ORC-504).
      const { autofill, emptyCharacter, setAbilityScores } = engine2014();
      const entity = random
        ? prepareToLimit(autofill(emptyCharacter(), { ...optionsOf(content), seed: randomSeed() }), content)
        : setAbilityScores(emptyCharacter(), STANDARD_SCORES, "standard-scores");
      navigate(`/build/${await addCharacter({ entity })}#${stepHash(NAME_STEP)}`);
    } catch (error) {
      console.error(error);
      setError("The character could not be made. Reload the page and try again.");
    }
  }

  return { create, error };
}

/**
 * The stored characters, from the summaries index, re-read whenever a
 * summary is written or deleted, the packs change, or on retry. Summaries
 * built with other homebrew are rebuilt in the background.
 */
export function useSummaries() {
  const version = useSummariesVersion();
  const fingerprint = useHomebrew((state) => state.fingerprint);
  const [attempt, setAttempt] = useState(0);
  const [summaries, setSummaries] = useState<CharacterSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: each of these values asks for a new read of the list.
  useEffect(() => {
    // A slow read must not replace a later one.
    let current = true;
    listSummaries().then(
      (list) => {
        if (!current) return;
        setSummaries(list);
        setError(null);
        // Its write changes useSummariesVersion, so the list is read again and finds nothing stale.
        refreshSummaries(list, () => current).catch(console.error);
      },
      () => current && setError("The characters could not be read from this browser"),
    );
    return () => {
      current = false;
    };
  }, [version, attempt, fingerprint]);

  const retry = () => {
    setError(null);
    setAttempt((n) => n + 1);
  };
  return { summaries, error, retry };
}

/** The race and classes line of a character row, for example "Half-Elf · Fighter 3 / Wizard 2". */
export function raceAndClasses(summary: CharacterSummary) {
  return [summary.race, summary.classes.map((c) => `${c.name} ${c.level}`).join(" / ")].filter(Boolean).join(" · ");
}

/** The style of a character row. A summary from before ORC-652 has none, and gives the default of its first class until refreshSummaries writes it. */
export const summaryStyle = (summary: CharacterSummary): SheetStyle => summary.style ?? classStyle(firstClassKey(summary));
