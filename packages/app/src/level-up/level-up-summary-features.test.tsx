// The features on the page Summary of the Level up popup (ORC-609, docs/design/level-up.md "New features" and "Features
// that scale"). new-features.test.ts has the rules of the list.
import "fake-indexeddb/auto";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { loadSrdClass } from "../compendium/srd-text.ts";
import { loadEngine } from "../engine/engine.ts";
import { closeApp, hero, popup, read, summaryOf } from "./test-level-up-popup.tsx";

vi.mock("../state/builder-character.tsx", { spy: true });
vi.mock("../compendium/srd-text.ts", { spy: true });

beforeAll(() => loadEngine());
afterEach(closeApp);

const group = (name: string) => within(popup()).getByRole("region", { name });
const groupNames = () =>
  within(popup())
    .getAllByRole("region")
    .map((region) => within(region).getByRole("heading", { level: 3 }).textContent);
/** The entry of the feature in the group, once the texts loaded. */
const feature = async (groupName: string, name: string) => {
  await screen.findByRole("region", { name: groupName });
  return within(group(groupName)).getByRole("heading", { level: 4, name }).closest("article")!;
};

test("when the Summary of a Barbarian 5 opens, then the groups are New features and Numbers, and no other heading shows", async () => {
  await summaryOf(hero("barbarian", 4));
  await screen.findByRole("region", { name: "New features" });
  expect(groupNames()).toEqual(["New features", "Numbers"]);
});

test("when a Fighter 4 levels up to 5, then New features has Extra Attack with its full text", async () => {
  await summaryOf(hero("fighter", 4));
  expect(read(await feature("New features", "Extra Attack"))).toMatch(
    /^Extra Attack ?Beginning at 5th level, you can attack twice.* 20th level in this class\.$/,
  );
});

test("given a long text, when the Summary opens, then it ends with … and Show all is under it, which opens the rest and becomes Show less", async () => {
  await summaryOf(hero("monk", 1));
  const ki = await feature("New features", "Ki");
  const cut = ki.querySelector("p")!.textContent!;
  expect(cut).toMatch(/\w…$/);
  expect(cut.length).toBeLessThanOrEqual(380);
  expect(cut.length).toBeGreaterThan(360);
  expect(ki.textContent).not.toContain("Ki save DC");

  const button = within(ki).getByRole("button", { name: "Show all of Ki" });
  expect(button.getAttribute("aria-expanded")).toBe("false");
  fireEvent.click(button);
  expect(ki.textContent).toContain("Ki save DC");
  fireEvent.click(within(ki).getByRole("button", { name: "Show less of Ki", expanded: true }));
  expect(ki.querySelector("p")!.textContent).toBe(cut);
});

test("given a class text file that does not load, when the Summary opens, then each new feature has the text of the sheet", async () => {
  vi.mocked(loadSrdClass).mockRejectedValue(new Error("offline"));
  await summaryOf(hero("rogue", 4));
  expect(read(await feature("New features", "Uncanny Dodge"))).toMatch(/^Uncanny Dodge ?Halve the damage from an attacker you can see/);
});

test("when a Rogue 4 levels up to 5, then the sentence of Sneak Attack has 2d6 struck out and 3d6 in bold", async () => {
  await summaryOf(hero("rogue", 4));
  const sneakAttack = await feature("Features that scale", "Sneak Attack");
  expect(sneakAttack.querySelector("s")!.textContent).toBe("2d6");
  expect(sneakAttack.querySelector("b")!.textContent).toBe(" 3d6");
  expect(read(sneakAttack)).toContain("from 2d6 to 3d6");
});

test("when a Monk 4 levels up to 5, then Ki points is in Numbers and not in Features that scale", async () => {
  await summaryOf(hero("monk", 4));
  await waitFor(() => expect(group("New features")).toBeTruthy());
  expect(read(group("Numbers"))).toContain("Ki points 4 to 5");
  expect(within(group("Features that scale")).queryByRole("heading", { name: /^Ki/ })).toBeNull();
});
