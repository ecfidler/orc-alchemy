import source from "@orc-alchemy/exporter-bookmarklet/bookmarklet.js?raw";
import { ButtonLink } from "@orc-alchemy/ui";
import { useEffect, useRef } from "react";
import { Link } from "react-router";
import { PAGE_TITLE } from "../compendium/entry-parts.tsx";
import { Code } from "./ImportLog.tsx";
import { STEP, STEP_TITLE, StepTitle } from "./ImportPage.tsx";

/** The exporter bookmarklet as a javascript: URL. */
const bookmarkletHref = `javascript:${encodeURIComponent(source)}`;

/** An ordered list of steps, with muted numbers. */
const STEPS = "list-decimal space-y-1.5 pl-6 marker:text-ink-muted marker:tabular-nums";
/** A note that applies only in some cases, under the steps. */
const NOTE = "text-[15px] text-ink-muted";

/**
 * The guide to moving from Dungeon Master's Vault (ORC-68), with the
 * exporter bookmarklet (ORC-66): it downloads every character and custom
 * magic item as one dmv-export bundle, for step 2 of the Import page. The
 * repository copy is docs/guides/moving-from-dungeon-masters-vault.md; keep
 * the two the same.
 */
export function DmvExporter() {
  const link = useRef<HTMLAnchorElement>(null);
  // React warns on a javascript: href in JSX, so set it on the element.
  useEffect(() => link.current?.setAttribute("href", bookmarkletHref), []);
  const importPage = (
    <Link to="/import" className="underline underline-offset-2">
      Import page
    </Link>
  );

  return (
    <>
      <ButtonLink icon="left" render={<Link to="/import" />}>
        Back to Import
      </ButtonLink>
      <h1 className={`mt-4 ${PAGE_TITLE}`}>Moving from Dungeon Master's Vault</h1>
      <p className="mt-2 text-ink-muted">
        This guide moves your homebrew, your characters and your custom magic items from Dungeon Master's Vault to Alchemy 5e. Do the steps in this order. The
        characters need the homebrew that they use.
      </p>

      <section className={STEP}>
        <StepTitle number={1}>Export your homebrew from Dungeon Master's Vault</StepTitle>
        <ol className={STEPS}>
          <li>Open Dungeon Master's Vault.</li>
          <li>Go to My Content.</li>
          <li>
            Click Export All. Your browser downloads <Code>all-content.orcbrew</Code>.
          </li>
        </ol>
        <p className={NOTE}>If you have no homebrew, go to step 2.</p>
        <p className={NOTE}>
          If Dungeon Master's Vault shows "Cannot export all plugins - some contain invalid data", export each pack on its own. In My Content, click the pack.
          Then click Export. Do this for each pack.
        </p>
      </section>

      <section className={STEP}>
        <StepTitle number={2}>Export your characters and magic items</StepTitle>
        <p className="py-1">
          <ButtonLink
            variant="solid"
            size="large"
            icon="download"
            className="cursor-grab"
            // biome-ignore lint/a11y/useValidAnchor: React refuses a javascript: href, so the effect above sets it on the element.
            render={<a ref={link} />}
          >
            Export from Dungeon Master's Vault
          </ButtonLink>
        </p>
        <ol className={STEPS}>
          <li>Drag the link above to your bookmarks bar.</li>
          <li>Open Dungeon Master's Vault.</li>
          <li>Log in.</li>
          <li>
            Click the bookmark. When the export is done, your browser downloads <Code>dmv-export.json</Code>.
          </li>
        </ol>
        <p className={NOTE}>
          If the bookmark shows "Log in to Dungeon Master's Vault first", log in. Then click the bookmark again. If you cannot use a bookmark, see "Without the
          bookmark" below.
        </p>
      </section>

      <section className={STEP}>
        <StepTitle number={3}>Import the homebrew first</StepTitle>
        <ol className={STEPS}>
          <li>Open the {importPage}.</li>
          <li>
            In step 1 of the Import page, Homebrew, choose <Code>all-content.orcbrew</Code>. If you exported each pack on its own, choose each file in turn.
          </li>
          <li>
            If the app shows key conflicts, choose rename or skip for each conflict. If the conflict is with a loaded pack, you can also choose replace. To keep
            every item, click Rename all.
          </li>
          <li>Click Apply and import.</li>
          <li>Read the import log. It names each item that it skipped and why.</li>
        </ol>
      </section>

      <section className={STEP}>
        <StepTitle number={4}>Then import the characters</StepTitle>
        <ol className={STEPS}>
          <li>
            In step 2 of the {importPage}, Character bundle, choose <Code>dmv-export.json</Code>.
          </li>
          <li>The app loads your custom magic items first, then lists each character that it imported.</li>
        </ol>
      </section>

      <section className={STEP}>
        <StepTitle number={5}>Check the sheets</StepTitle>
        <ol className={STEPS}>
          <li>Open each character.</li>
          <li>Compare its sheet with the sheet in Dungeon Master's Vault.</li>
          <li>Check the name, the classes and levels, the ability scores, Armor Class, Hit Points and the spells.</li>
        </ol>
      </section>

      <section className={STEP}>
        <h2 className={STEP_TITLE}>If a character has unresolved content</h2>
        <p>
          A character can use a race, a class, a spell or another option that the app cannot find. The Imported characters section then shows "Unresolved
          content" under the character. The sheet leaves that content out.
        </p>
        <ul className="list-disc space-y-1.5 pl-6 marker:text-ink-muted">
          <li>The usual cause is a homebrew pack that is not loaded. Load the pack in step 1 of the {importPage}. Then click Check again.</li>
          <li>If the app suggests a new key, choose it. Then click Remap. The app saves the character with the new key.</li>
          <li>If you do not have the content, leave it unresolved. The rest of the character still works.</li>
        </ul>
      </section>

      <section className={STEP}>
        <h2 className={STEP_TITLE}>Without the bookmark</h2>
        <p>You can move one character at a time from its public link.</p>
        <p>This way does not move custom magic items. Import your homebrew first.</p>
        <ol className={STEPS}>
          <li>Open Dungeon Master's Vault.</li>
          <li>Log in.</li>
          <li>In Character List, click open next to the character.</li>
          <li>
            Click View. The address now ends in <Code>/pages/dnd/5e/characters/</Code> and a number.
          </li>
          <li>
            In the address, change <Code>/pages/dnd/5e/characters/</Code> to <Code>/dnd/5e/characters/</Code>.
          </li>
          <li>Open the new address. Your browser downloads a file with no extension.</li>
          <li>In step 3 of the {importPage}, One character, choose that file.</li>
        </ol>
      </section>
    </>
  );
}
