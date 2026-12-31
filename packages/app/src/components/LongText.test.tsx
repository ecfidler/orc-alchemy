import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { SheetText } from "./LongText.tsx";

afterEach(cleanup);

test("a plain text shows as it is, with its line breaks", () => {
  const { container } = render(<SheetText name="Deep Reserves" text={"A pool of_healing.\nRoll 1d4 | 1d6."} />);
  expect(container.textContent).toBe("A pool of_healing.\nRoll 1d4 | 1d6.");
  expect(container.firstElementChild!.className).toBe("whitespace-pre-line");
});

test("Markdown shows as blocks, and a link as plain text", () => {
  const { container } = render(<SheetText name="Ki" text={"### Ki Save\n\n**Lead.** Cast [[spells:web|web]].\n- One"} />);
  expect(screen.getByRole("heading", { level: 4, name: "Ki Save" })).toBeTruthy();
  expect(screen.getByRole("listitem").textContent).toBe("One");
  expect(container.querySelector("a")).toBeNull();
  expect(container.textContent).toBe("Ki SaveLead. Cast web.One");
});

test("a text of more than 460 characters is cut at the last space before 380, and Show all opens the rest", () => {
  const text = `${"word ".repeat(100)}end.`;
  const { container } = render(<SheetText name="Ki" text={text} />);
  const cut = container.querySelector("p")!.textContent!;
  expect(cut).toBe(`${"word ".repeat(76).trim()}…`);
  expect(container.querySelector("p")!.className).toBe("whitespace-pre-line");
  fireEvent.click(screen.getByRole("button", { name: "Show all of Ki", expanded: false }));
  expect(container.textContent).toContain("end.");
  fireEvent.click(screen.getByRole("button", { name: "Show less of Ki", expanded: true }));
  expect(container.querySelector("p")!.textContent).toBe(cut);
});

test("a text of 460 characters is not cut", () => {
  render(<SheetText name="Ki" text={"a".repeat(460)} />);
  expect(screen.queryByRole("button")).toBeNull();
});

test("the tables of a text count too, so many tables do not fill the box", () => {
  const table = (land: string) => `### ${land}\n\n| Level | Spells |\n| --- | --- |\n${"| 3rd | [[spells:web|web]] and more words |\n".repeat(9)}`;
  const { container } = render(<SheetText name="Circle Spells" text={`You gain spells.\n\n${["Arctic", "Coast", "Desert"].map(table).join("\n")}`} />);
  expect(container.querySelector("table")).toBeNull();
  expect(container.querySelector("p")!.textContent).toBe("You gain spells…");
  fireEvent.click(screen.getByRole("button", { name: "Show all of Circle Spells" }));
  expect(container.querySelectorAll("table")).toHaveLength(3);
});

test("the damage types before the word damage are in color on the sheet: in a plain text, in Markdown and in a cut text (ORC-649)", () => {
  const colored = () => [...document.querySelectorAll<HTMLElement>("[style]")].map((word) => [word.textContent, word.style.getPropertyValue("--damage")]);
  const cold = [["cold", "var(--damage-cold)"]];
  const text = "You have resistance to cold damage.";
  for (const shown of [text, `**Hide.** ${text}\n- One`, `${text} ${"word ".repeat(100)}end.`]) {
    render(<SheetText name="Frost Hide" text={shown} />);
    expect(colored(), shown).toEqual(cold);
    cleanup();
  }
});
