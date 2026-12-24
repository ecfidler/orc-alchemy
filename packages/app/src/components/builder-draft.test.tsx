// The builder's controls on a draft (ORC-598, docs/design/level-up.md "The draft"): a pick in each control that the
// Level up popup uses changes the draft, and not the open character, its record or its autosave draft.
import "fake-indexeddb/auto";
import { answerConfirmDialog, notBusy } from "@orc-alchemy/ui/testing";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeAll, expect, test } from "vitest";
import { type StepName, useBuilderSteps } from "../engine/builder.ts";
import { CUSTOM_PACK } from "../engine/custom.ts";
import { engine, loadEngine, type StrictEntity } from "../engine/engine.ts";
import { fighter20 } from "../engine/test-feats.ts";
import { character } from "../engine/test-level-up.ts";
import { BuilderCharacterProvider, createDraft, useBuilderEvaluation } from "../state/builder-character.tsx";
import { addCharacter, flushAutosave, useCharacter } from "../state/character.ts";
import { getCharacter, getDraft } from "../storage/characters.ts";
import { Selection } from "./Builder.tsx";
import { BuilderStatusToast, StepFrameProvider } from "./builder-context.tsx";
import { ProficienciesStep } from "./ProficienciesStep.tsx";
import { SpellStepSelection } from "./Spells.tsx";
import { box, openPopup } from "./spells-step-testing.tsx";
import { resetBuilder } from "./test-builder.tsx";
import { closed, dialogNamed, save } from "./test-customize-dialog.ts";
import { addClass, changeClass, pickIn, picksIn, section } from "./test-pick.ts";

beforeAll(() => loadEngine());
afterEach(resetBuilder);

/** The controls of one builder step of the character that the controls work on, with no builder page around them. */
function Step({ name }: { name: StepName }) {
  const { selections, content, sheet } = useBuilderEvaluation();
  const steps = useBuilderSteps(selections, content, sheet);
  const step = steps.find((s) => s.name === name)!;
  const each = (control: (selection: (typeof step.selections)[number]) => ReactNode) =>
    step.selections.map((selection) => <div key={selection.actualPath.join("/")}>{control(selection)}</div>);
  return (
    <StepFrameProvider steps={steps} step={step}>
      {name === "Proficiencies" ? (
        <ProficienciesStep step={step} section={(selection) => <Selection selection={selection} />} />
      ) : (
        each((selection) => (name === "Spells" ? <SpellStepSelection selection={selection} /> : <Selection selection={selection} />))
      )}
    </StepFrameProvider>
  );
}

/**
 * Stores and opens `entity`, and shows the step with a draft of it. `unchanged` fails the test when
 * the open character, its record or its autosave draft changed since.
 */
async function openDraft(step: StepName, entity: StrictEntity) {
  const id = await addCharacter(entity, "2014", null);
  const record = await getCharacter(id);
  act(() => useCharacter.getState().load(id, entity));
  const open = useCharacter.getState();
  const draft = createDraft(entity, undefined);
  render(
    <BuilderStatusToast>
      <BuilderCharacterProvider store={draft}>
        <Step name={step} />
      </BuilderCharacterProvider>
    </BuilderStatusToast>,
  );
  async function unchanged() {
    expect(useCharacter.getState()).toBe(open);
    await flushAutosave();
    expect(await getCharacter(id)).toEqual(record);
    expect(await getDraft(id)).toBeUndefined();
  }
  /** The keys that the draft has picked at the path, with slashes. */
  const picked = (path: string) => {
    const { selections } = engine().evaluate(draft.getState().entity!);
    return selections.find((s) => s.actualPath.join("/") === path)?.selected;
  };
  return { draft, picked, unchanged };
}

const toast = () => document.querySelector<HTMLElement>("[data-toast-status]");

test("the class cards and their modal, a class block, its option cards and its subclass", async () => {
  const { draft, unchanged } = await openDraft("Class", character("fighter", 3));
  await pickIn(section("Fighting Style"), "Defense");
  expect(picksIn(section("Fighting Style"))).toEqual(["Defense"]);
  await pickIn(section("Martial Archetype"), "Champion");
  expect(engine().evaluate(draft.getState().entity!).built.levels.fighter.subclass).toBe("champion");
  // The question before a change plans it for the draft, which has the picks that go.
  await changeClass("Fighter", "Bard");
  expect(await answerConfirmDialog("Replace")).toMatch(/Bard/);
  expect(Object.keys(engine().evaluate(draft.getState().entity!).built.levels)).toEqual(["bard"]);
  await unchanged();
});

test("Add a class", async () => {
  const strong = engine().setField(character("fighter", 1), ["ability-scores", "manual-entry"], {
    ...Object.fromEntries(["str", "dex", "con", "int", "wis", "cha"].map((a) => [`~:orcpub.dnd.e5.character/${a}`, 15])),
  }) as StrictEntity;
  const { draft, unchanged } = await openDraft("Class", strong);
  await addClass("Rogue");
  expect(Object.keys(engine().evaluate(draft.getState().entity!).built.levels)).toEqual(["fighter", "rogue"]);
  await unchanged();
});

test("the ability boxes, and a refusal of the engine in the status toast", async () => {
  const { draft, unchanged } = await openDraft("Ability scores", engine().select(character("fighter", 1), ["race"], "half-elf") as StrictEntity);
  const increase = within(screen.getByRole("region", { name: /^Ability Score Increase: Half-Elf/ })).getByRole("button", { name: "Increase Strength" });
  fireEvent.click(increase);
  await notBusy();
  const once = draft.getState().entity;
  expect(toast()?.textContent ?? "").toBe("");
  fireEvent.click(increase);
  await notBusy();
  expect(toast()?.textContent).toMatch(/different abilities/);
  expect(toast()?.dataset.tone).toBe("error");
  expect(draft.getState().entity).toBe(once);
  await unchanged();
});

test("the skills, a list with a Choose button or a picker, and Expertise", async () => {
  const { unchanged } = await openDraft("Proficiencies", character("rogue", 1));
  await pickIn(section("Skills: Rogue"), "Stealth");
  expect(picksIn(section("Skills: Rogue"))).toEqual(["Stealth"]);
  await pickIn(section("Expertise: Rogue"), "Two Skills");
  await pickIn(section("Skill Expertise: Rogue"), "Stealth");
  expect(picksIn(section("Skill Expertise: Rogue"))).toEqual(["Stealth"]);
  await unchanged();
});

test("a tool and a language", async () => {
  const acolyte = engine().select(character("bard", 1), ["background"], "acolyte") as StrictEntity;
  const { unchanged } = await openDraft("Proficiencies", acolyte);
  const tools = screen.getByRole("group", { name: "Tools" });
  await pickIn(within(tools).getAllByRole("region")[0], "Lute");
  expect(picksIn(within(tools).getAllByRole("region")[0])).toEqual(["Lute"]);
  const languages = screen.getByRole("group", { name: "Languages" });
  await pickIn(within(languages).getAllByRole("region")[0], "Elvish");
  expect(picksIn(within(languages).getAllByRole("region")[0])).toEqual(["Elvish"]);
  await unchanged();
});

test("the Add spells popup", async () => {
  const { picked, unchanged } = await openDraft("Spells", character("bard", 1));
  await screen.findByRole("button", { name: "Add spells: Bard Cantrips Known" });
  openPopup("Bard Cantrips Known");
  fireEvent.click(box("Light"));
  await notBusy();
  expect(box("Light")).toBeChecked();
  expect(picked("class/bard/bard-cantrips-known")).toEqual(["light"]);
  await unchanged();
});

test("the feats list, and Customize, which writes the custom content of the draft", async () => {
  const { draft, unchanged } = await openDraft("Feats", fighter20());
  fireEvent.click(screen.getByRole("button", { name: "Customize Grappler" }));
  fireEvent.click(save(await dialogNamed("Customize Grappler")));
  await closed();
  // The draft shows its copy, which only its own custom content has.
  expect(screen.getByRole("button", { name: "Edit custom Grappler (Custom)" })).toBeTruthy();
  expect(draft.getState().custom).toMatchObject({ "~:orcpub.dnd.e5/feats": { "~:grappler-custom": { "~:option-pack": CUSTOM_PACK } } });
  fireEvent.click(screen.getByRole("button", { name: "Remove Grappler (Custom)" }));
  await notBusy();
  expect(screen.queryByRole("button", { name: "Remove Grappler (Custom)" })).toBeNull();
  await unchanged();
});
