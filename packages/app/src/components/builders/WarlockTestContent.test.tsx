// ORC-76 done-when: the forms recreate the whole warlock-test-content pack of
// the fixtures (the Spy background, the Keen Mind feat and the Drow subrace),
// and its .orcbrew export reads back as the fixture's pack.
import { validateForExport } from "@orc-alchemy/engine/2014/orcbrew";
import "fake-indexeddb/auto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, expect, test } from "vitest";
import { withoutDisabledFlag } from "../../engine/content.ts";
import { engine2014, type Homebrew, loadEngine2014 } from "../../engine/engine-2014.ts";
import { orcbrewHomebrew, useHomebrew } from "../../state/homebrew.ts";
import { HomebrewBuilder } from "../HomebrewBuilder.tsx";
import { addModifier, choose, pick } from "./test-picks.ts";

beforeAll(() => loadEngine2014());
afterEach(async () => {
  cleanup();
  for (const { id } of useHomebrew.getState().packs) await useHomebrew.getState().remove(id);
});

const PACK = "Warlock Test Content";
const fixture = join(import.meta.dirname, "../../../../../fixtures/orcbrew/warlock-test-content.orcbrew");

function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      { path: "/content", element: <h1>My Content</h1> },
      { path: "/content/new/:type", element: <HomebrewBuilder /> },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

const type = (label: string, value: string) =>
  fireEvent.change(screen.queryByRole("textbox", { name: label }) ?? screen.getByRole("combobox", { name: label }), { target: { value } });
const check = (group: string, label: string) => fireEvent.click(within(screen.getByRole("group", { name: group })).getByRole("checkbox", { name: label }));
async function save(router: ReturnType<typeof renderAt>) {
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(router.state.location.pathname).toBe("/content"), { timeout: 10_000 });
  cleanup();
}
function addTrait(name: string, description: string) {
  fireEvent.click(screen.getByRole("button", { name: "Add a feature" }));
  type("Feature 1 name", name);
  type("Feature 1 description", description);
}

test("the background, feat and subrace forms recreate the warlock test content pack", async () => {
  let router = renderAt("/content/new/background");
  await screen.findByRole("textbox", { name: "Name" });
  type("Pack to save in", PACK);
  type("Name", "Spy");
  type(
    "Description",
    "Criminal variant. Ported from test/cljc/orcpub/dnd/e5/warlock_test.clj (spy-bg-cfg) so the warlock golden character can be built from an .orcbrew pack.",
  );
  await pick("Skill proficiencies", "Add a skill", ["Deception", "Stealth"]);
  addTrait("Criminal Contact", "reliable criminal underworld contact");
  await save(router);

  router = renderAt("/content/new/feat");
  await screen.findByRole("button", { name: "Add a prerequisite" });
  type("Pack to save in", PACK);
  type("Name", "Keen Mind");
  type("Description", "increase INT by 1; always know north; recall anything within a month");
  check("Ability Increase Options", "Intelligence");
  await save(router);

  router = renderAt("/content/new/subrace");
  await screen.findByRole("button", { name: "Add a spell" });
  type("Pack to save in", PACK);
  type("Name", "Dark Elf (Drow)");
  await choose("Race", "Elf");
  await choose("Charisma", "+1");
  await choose("Darkvision", "120");
  await addModifier("Weapon Proficiencies");
  await pick("Weapon Proficiencies", "Add a weapon", ["Rapier", "Shortsword", "Crossbow, hand"]);
  addTrait("Sunlight Sensitivity", "Disadvantage on attack and perception rolls in direct sunlight");
  await save(router);

  expect(validateForExport(useHomebrew.getState().homebrew!).valid).toBe(true);
  const parsed = engine2014().parseOrcbrew(readFileSync(fixture, "utf8"), { name: PACK }).data as Homebrew;
  expect(Object.keys(parsed)).toEqual([PACK]);
  expect(Object.keys(parsed[PACK]).sort()).toEqual(["~:orcpub.dnd.e5/backgrounds", "~:orcpub.dnd.e5/feats", "~:orcpub.dnd.e5/subraces"]);
  const exported = engine2014().exportOrcbrew(orcbrewHomebrew(), { pack: PACK });
  if (!("text" in exported)) throw new Error("The pack did not export");
  // The whole pack, without the old pack flag, as in the ORC-75 fixture tests.
  expect(engine2014().parseOrcbrew(exported.text, { name: PACK }).data![PACK]).toEqual(withoutDisabledFlag(parsed[PACK]));
});
