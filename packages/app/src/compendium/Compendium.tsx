// The frame of the Compendium pages (ORC-391, docs/design/compendium.md "The pages and their addresses"): the index
// for the pages, a list, an entry, and the page of an entry that is not there. The router loads
// this module, with the index and the SRD files, only when a Compendium page opens.

import { Toast } from "@orc-alchemy/ui";
import { useEffect, useMemo, useState } from "react";
import { Link, Outlet, ScrollRestoration, useOutletContext, useParams } from "react-router";
import { NotFound, PageNotFound } from "../components/NotFound.tsx";
import { usePageTitle } from "../components/page-title.ts";
import { useFlashStatus } from "../state/flash.ts";
import { restorePacks, useHomebrew } from "../state/homebrew.ts";
import { displayNames } from "../storage/packs.ts";
import { ClassList } from "./ClassList.tsx";
import { EntryPage, listOf } from "./Entry.tsx";
import { type CompendiumIndex, LIST_TYPES, loadSrd, makeIndex, type SrdContent, TYPES } from "./index.ts";
import { SpellTable } from "./SpellTable.tsx";
import { TypeTable } from "./TypeTable.tsx";

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/**
 * The index of the SRD and the packs that are on, or undefined until the SRD files load and the stored packs are back.
 * A change in My Content makes a new index. A load that fails gives the problem, and `retry` tries again.
 */
function useCompendium() {
  const homebrew = useHomebrew((state) => state.homebrew);
  const packs = useHomebrew((state) => state.packs);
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
  const index = useMemo(() => srd && makeIndex(srd, homebrew, displayNames(packs)), [srd, homebrew, packs]);
  return { index, problem, retry: () => setAttempt((n) => n + 1) };
}

/** The route of all Compendium pages: it gives them the index. A load that fails shows in the toast, and so does the save that opened the page. */
export function CompendiumLayout() {
  const { index, problem, retry } = useCompendium();
  // The status of the save of a homebrew form that opened an entry (ORC-489).
  const saved = useFlashStatus();
  return (
    <>
      <Outlet context={index} />
      {/* Back and Forward give the place of the page after the page renders; the place that the browser gives is too
          early for a long table, which the router renders after the browser scrolls (ORC-399). */}
      <ScrollRestoration />
      <Toast
        status={saved.text}
        statusKey={saved.key}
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
 * A list (`/compendium/<type>`): a table in the list frame, the spells table, or the cards of the classes. A type word
 * that the app does not know, or the word of a type with no list, is the not-found page.
 */
export function TypeList() {
  const type = listTypeOf(useParams().type);
  const index = useIndex();
  // The name of the list, its h1, is the tab title too (ORC-512).
  usePageTitle(type?.name);
  if (type === undefined) return <PageNotFound to="/compendium" back="Back to Compendium" />;
  if (type.word === "classes") return <ClassList type={type} index={index} />;
  if (type.word === "spells") return <SpellTable type={type} index={index} />;
  // A new type is a new list, with its own name box.
  return <TypeTable key={type.word} type={type} index={index} />;
}

/**
 * An SRD entry (`/compendium/<type>/srd/<key>`) or a pack entry (`/compendium/<type>/pack/<pack name>/<key>`), in the
 * entry frame (Entry.tsx). An item that the index does not have shows the not-found page once the index is there, with a
 * link to the list of the type, or to the first page for a type with no list.
 */
export function Entry() {
  const { type: word, pack, key = "" } = useParams();
  const index = useIndex();
  const type = entryTypeOf(word);
  if (type === undefined) return <PageNotFound to="/compendium" back="Back to Compendium" />;
  if (index === undefined) return null;
  const item = index.item(type.word, pack === undefined ? "SRD" : { pack }, key);
  if (item === undefined) {
    // The list that shows the items of the type, or else the first page.
    const list = listOf(type.word);
    const [to, back] = list ? [`/compendium/${list.word}`, `Back to ${list.many}`] : ["/compendium", "Back to Compendium"];
    return <EntryNotFound one={type.one} pack={pack === undefined ? undefined : index.pack(pack)} to={to} back={back} />;
  }
  return <EntryPage item={item} index={index} />;
}

/**
 * The page of an entry that is not there (ORC-422, spec "The pages and their addresses"). An SRD address has the
 * heading alone. A pack address says which of the two is absent: the pack, as for a link of another person to their
 * homebrew content, or the item in a pack that is on.
 */
function EntryNotFound({ one, pack, to, back }: { one: string; pack?: { name: string; on: boolean }; to: string; back: string }) {
  if (pack === undefined) return <NotFound heading="This entry is not in the Compendium" to={to} back={back} />;
  if (pack.on)
    return (
      <NotFound heading={`This ${one} is not in the pack "${pack.name}"`} to={to} back={back}>
        <p>
          The pack is in your Compendium, but it has no {one} with this address. The {one} was possibly deleted, renamed, or turned off in My Content.
        </p>
      </NotFound>
    );
  return (
    <NotFound heading={`The pack "${pack.name}" is not in your Compendium`} to={to} back={back}>
      <p>
        This link opens {/^[aeiou]/.test(one) ? "an" : "a"} {one} from a pack named "{pack.name}". A pack is homebrew content, and each person keeps their own
        packs in their own browser. The person who made the link has this pack, but this browser does not have it, or the pack is off.
      </p>
      <p>
        To read the {one}, import the pack on the{" "}
        <Link to="/import" className="underline">
          Import page
        </Link>
        , or turn it on in{" "}
        <Link to="/content" className="underline">
          My Content
        </Link>
        .
      </p>
    </NotFound>
  );
}
