import { validateForExport } from "@orc-alchemy/engine/2014/orcbrew";
import "fake-indexeddb/auto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { itemAt } from "@orc-alchemy/engine/2014/stored";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, expect, test } from "vitest";
import { type BuilderSelection, builderSteps } from "../../engine/builder.ts";
import { evaluationOf } from "../../engine/character-2014.ts";
import { engine2014, type Homebrew, loadEngine2014 } from "../../engine/engine-2014.ts";
import { buildCharacter } from "../../engine/test-characters.ts";
import { useHomebrew } from "../../state/homebrew.ts";
import { HomebrewBuilder } from "../HomebrewBuilder.tsx";

beforeAll(() => loadEngine2014());
afterEach(async () => {
  cleanup();
  for (const { id } of useHomebrew.getState().packs) await useHomebrew.getState().remove(id);
});

const orcbrewDir = join(import.meta.dirname, "../../../../../fixtures/orcbrew");

function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      { path: "/content", element: <h1>My Content</h1> },
      { path: "/content/new/:type", element: <HomebrewBuilder /> },
      { path: "/content/edit/:type/:pack/:key", element: <HomebrewBuilder /> },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

const save = () => screen.getByRole<HTMLButtonElement>("button", { name: "Save" });
const type = (label: string, value: string) =>
  fireEvent.change(screen.queryByRole("textbox", { name: label }) ?? screen.getByRole("combobox", { name: label }), { target: { value } });
const problems = (label: string) => screen.queryByRole("list", { name: `Problems: ${label}` })?.textContent ?? null;
const stored = (pack: string, key: string) => {
  const plugin = useHomebrew.getState().packs.find((p) => p.id === pack)?.plugin;
  return plugin && itemAt(plugin, "~:orcpub.dnd.e5/languages", `~:${key}`);
};
async function saved(router: ReturnType<typeof renderAt>) {
  fireEvent.click(save());
  await waitFor(() => expect(router.state.location.pathname).toBe("/content"), { timeout: 10_000 });
}

/** The selection keyed key anywhere in the steps, under the selected options. */
function find(selections: BuilderSelection[], key: string): BuilderSelection | undefined {
  for (const s of selections) {
    if (s.key === key) return s;
    const found = find(
      s.options.flatMap((o) => o.selections),
      key,
    );
    if (found) return found;
  }
}

test("a new language form opens with no problem; a Save with no name shows the problem under the field and saves nothing (ORC-489)", async () => {
  renderAt("/content/new/language");
  await screen.findByRole("textbox", { name: "Name" });
  expect(problems("Name")).toBeNull();
  expect(save().disabled).toBe(false);
  fireEvent.click(save());
  expect(problems("Name")).toBe("Name is required.");
  type("Name", "1 Stone");
  expect(problems("Name")).toBe("Name must start with a letter.");
  type("Name", "Deep Stone");
  expect(problems("Name")).toBeNull();
});

test("the form recreates the Deep Stone language of the drift-04 fixture, Edit loads it back, and a human can learn it", async () => {
  const router = renderAt("/content/new/language");
  await screen.findByRole("textbox", { name: "Name" });
  type("Pack to save in", "Drift 04");
  type("Name", "Deep Stone");
  await saved(router);

  const parsed = engine2014().parseOrcbrew(readFileSync(join(orcbrewDir, "drift-04-trailing-commas.orcbrew"), "utf8")).data as Homebrew;
  const fixture = itemAt(Object.values(parsed)[0], "~:orcpub.dnd.e5/languages", "~:deep-stone");
  expect(fixture).toHaveProperty("~:name", "Deep Stone");
  expect(stored("Drift 04", "deep-stone")).toEqual(fixture);
  expect(validateForExport(useHomebrew.getState().homebrew!).valid).toBe(true);

  // The language is one of a human's language choices.
  const { homebrew } = useHomebrew.getState().content;
  const human = buildCharacter([], [[["race"], "human"]], undefined, { homebrew });
  const steps = builderSteps(evaluationOf(human.entity, { homebrew }).selections);
  const languages = find(
    steps.flatMap((s) => s.selections),
    "languages",
  )!;
  expect(languages.options.find((o) => o.key === "deep-stone")?.name).toBe("Deep Stone");

  cleanup();
  renderAt("/content/edit/language/Drift%2004/deep-stone");
  await screen.findByRole("form", { name: "Edit language" });
  expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Name" }).value).toBe("Deep Stone");
  type("Description", "The tongue of the deep earth.");
  expect(save().disabled).toBe(false);
});

test("the description is stored as :description", async () => {
  const router = renderAt("/content/new/language");
  await screen.findByRole("textbox", { name: "Name" });
  type("Name", "Thieves Hand");
  type("Description", "Signs made with the hands.");
  await saved(router);
  expect(stored("Default Option Source", "thieves-hand")).toEqual({
    "~:name": "Thieves Hand",
    "~:key": "~:thieves-hand",
    "~:option-pack": "Default Option Source",
    "~:description": "Signs made with the hands.",
  });

  cleanup();
  renderAt("/content/edit/language/Default%20Option%20Source/thieves-hand");
  await screen.findByRole("form", { name: "Edit language" });
  expect(screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Description" }).value).toBe("Signs made with the hands.");
  expect(validateForExport(useHomebrew.getState().homebrew!).valid).toBe(true);
});
