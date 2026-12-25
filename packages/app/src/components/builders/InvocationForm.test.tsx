import { validateForExport } from "@orc-alchemy/engine/2014/orcbrew";
import "fake-indexeddb/auto";
import { itemAt } from "@orc-alchemy/engine/2014/stored";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, expect, test } from "vitest";
import { type BuilderSelection, builderSteps } from "../../engine/builder.ts";
import { evaluationOf } from "../../engine/character-2014.ts";
import { loadEngine2014 } from "../../engine/engine-2014.ts";
import { buildCharacter } from "../../engine/test-characters.ts";
import { useHomebrew } from "../../state/homebrew.ts";
import { HomebrewBuilder } from "../HomebrewBuilder.tsx";

beforeAll(() => loadEngine2014());
afterEach(async () => {
  cleanup();
  for (const { id } of useHomebrew.getState().packs) await useHomebrew.getState().remove(id);
});

const DEFAULT = "Default Option Source";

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
const stored = (key: string) => {
  const plugin = useHomebrew.getState().packs.find((p) => p.id === DEFAULT)?.plugin;
  return plugin && itemAt(plugin, "~:orcpub.dnd.e5/invocations", `~:${key}`);
};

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

test("a new eldritch invocation form opens with no problem; a Save with no name shows the problem under the field and saves nothing (ORC-489)", async () => {
  renderAt("/content/new/invocation");
  await screen.findByRole("textbox", { name: "Name" });
  expect(problems("Name")).toBeNull();
  expect(save().disabled).toBe(false);
  fireEvent.click(save());
  expect(problems("Name")).toBe("Name is required.");
  type("Name", "2 Bad");
  expect(problems("Name")).toBe("Name must start with a letter.");
  type("Name", "Eyes of the Abyss");
  expect(problems("Name")).toBeNull();
});

test("the eldritch invocation is stored as the old save stores it, Edit loads it back, and it is one of a warlock 2's invocation choices", async () => {
  const router = renderAt("/content/new/invocation");
  await screen.findByRole("textbox", { name: "Name" });
  type("Name", "Eyes of the Abyss");
  type("Description", "You can see in magical darkness to 60 feet.");
  fireEvent.click(save());
  await waitFor(() => expect(router.state.location.pathname).toBe("/content"), { timeout: 10_000 });
  expect(stored("eyes-of-the-abyss")).toEqual({
    "~:name": "Eyes of the Abyss",
    "~:key": "~:eyes-of-the-abyss",
    "~:option-pack": DEFAULT,
    "~:description": "You can see in magical darkness to 60 feet.",
  });
  expect(validateForExport(useHomebrew.getState().homebrew!).valid).toBe(true);

  const { homebrew } = useHomebrew.getState().content;
  const { entity } = buildCharacter([["warlock", 2]], [], undefined, { homebrew });
  const steps = builderSteps(evaluationOf(entity, { homebrew }).selections);
  const choices = find(
    steps.flatMap((s) => s.selections),
    "eldritch-invocations",
  )!;
  expect(choices.options.find((o) => o.key === "eyes-of-the-abyss")?.name).toBe("Eyes of the Abyss");

  cleanup();
  renderAt(`/content/edit/invocation/${encodeURIComponent(DEFAULT)}/eyes-of-the-abyss`);
  await screen.findByRole("form", { name: "Edit eldritch invocation" });
  expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Name" }).value).toBe("Eyes of the Abyss");
  expect(screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Description" }).value).toBe("You can see in magical darkness to 60 feet.");
  expect(save().disabled).toBe(false);
});
