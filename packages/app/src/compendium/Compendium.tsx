// The frame of the Compendium pages (ORC-391, docs/design/compendium.md "The pages and their addresses"): the index
// for the pages, a list and an entry as a plain heading, and the page of an entry that is not there. The router loads
// this module, with the index and the SRD files, only when a Compendium page opens.

import { Toast } from "@orc-alchemy/ui";
import { useEffect, useMemo, useState } from "react";
import { Outlet, useOutletContext, useParams } from "react-router";
import { NotFound } from "../components/NotFound.tsx";
import { restorePacks, useHomebrew } from "../state/homebrew.ts";
import { type CompendiumIndex, LIST_TYPES, loadSrd, makeIndex, type SrdContent, TYPES } from "./index.ts";
import { ListHeading } from "./ListFrame.tsx";
import { TypeTable } from "./TypeTable.tsx";

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/**
 * The index of the SRD and the packs that are on, or undefined until the SRD files load and the stored packs are back.
 * A change in My Content makes a new index. A load that fails gives the problem, and `retry` tries again.
 */
function useCompendium() {
  const homebrew = useHomebrew((state) => state.homebrew);
  const [srd, setSrd] = useState<SrdContent>();
  const [problem, setProblem] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new attempt runs the load again.
  useEffect(() => {
    let current = true;
    setProblem(null);
    const restored = restorePacks().catch((e) => {
      if (current) setProblem(`The stored homebrew could not be read from this browser: ${message(e)}`);
    });
    Promise.all([loadSrd(), restored]).then(
      ([content]) => current && setSrd(content),
      (e) => current && setProblem(`The Compendium could not load: ${message(e)}`),
    );
    return () => {
      current = false;
    };
  }, [attempt]);
  const index = useMemo(() => srd && makeIndex(srd, homebrew), [srd, homebrew]);
  return { index, problem, retry: () => setAttempt((n) => n + 1) };
}

/** The route of all Compendium pages: it gives them the index, and a load that fails shows in the toast. */
export function CompendiumLayout() {
  const { index, problem, retry } = useCompendium();
  return (
    <>
      <Outlet context={index} />
      <Toast
        status=""
        statusKey={0}
        noteName="Compendium problem"
        note={problem === null ? null : { text: problem, action: { label: "Try again", onClick: retry } }}
      />
    </>
  );
}

/** The index for a Compendium page, or undefined while it loads. */
export const useIndex = () => useOutletContext<CompendiumIndex | undefined>();

/** The type of a list by the word in its address. A type with no list (ORC-404), like an unknown word, has none. */
const listTypeOf = (word: string | undefined) => LIST_TYPES.find((type) => type.word === word);

/** The type of an entry by the word in its address. A type with no page (ORC-404), like an unknown word, has none. */
const entryTypeOf = (word: string | undefined) => TYPES.find((type) => type.word === word && type.pages !== "none");

/**
 * A list (`/compendium/<type>`): a table in the list frame. The classes list (ORC-397) and the spells list (ORC-393) show
 * the Back button and the heading until their tickets. A type word that the app does not know, or the word of a type
 * with no list, is the not-found page.
 */
export function TypeList() {
  const type = listTypeOf(useParams().type);
  const index = useIndex();
  if (type === undefined) return <NotFound />;
  if (type.word === "classes" || type.word === "spells") return <ListHeading type={type} index={index} />;
  // A new type is a new list, with its own name box.
  return <TypeTable key={type.word} type={type} index={index} />;
}

/**
 * An SRD entry (`/compendium/<type>/srd/<key>`) or a pack entry (`/compendium/<type>/pack/<pack name>/<key>`). ORC-395
 * builds it; here it is the heading. An item that the index does not have shows "This entry is not in the Compendium"
 * once the index is there, with a link to the list of the type, or to the first page for a type with no list.
 */
export function Entry() {
  const { type: word, pack, key = "" } = useParams();
  const index = useIndex();
  const type = entryTypeOf(word);
  if (type === undefined) return <NotFound />;
  if (index === undefined) return null;
  const item = index.item(type.word, pack === undefined ? "SRD" : { pack }, key);
  if (item === undefined) {
    // The list that shows the items of the type: its own list, the races list for a subrace, or else the first page.
    const list = type.word === "subraces" ? listTypeOf("races") : LIST_TYPES.find((listed) => listed === type);
    const [to, back] = list ? [`/compendium/${list.word}`, `Back to ${list.many}`] : ["/compendium", "Back to Compendium"];
    return <NotFound heading="This entry is not in the Compendium" to={to} back={back} />;
  }
  return <h1 className="text-xl">{item.name}</h1>;
}
