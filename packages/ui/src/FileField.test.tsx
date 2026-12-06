import { act, cleanup, createEvent, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { FileField } from "./FileField.tsx";

afterEach(cleanup);

const choose = (label: string, file: File) => fireEvent.change(screen.getByLabelText(label), { target: { files: [file] } });

/** A drag event with files on it, as a browser gives when a file is dragged from the desktop. */
function dragged(type: "dragEnter" | "dragOver" | "drop", target: Element, files: File[]) {
  const event = createEvent[type](target);
  Object.defineProperty(event, "dataTransfer", { value: { types: ["Files"], files, dropEffect: "none" } });
  fireEvent(target, event);
  return event;
}

test("the label names the file input, which takes the accept, and the hint describes it", () => {
  render(<FileField label="Load a list" accept=".csv" hint="A .csv file." onFile={() => {}} />);
  const input = screen.getByLabelText("Load a list") as HTMLInputElement;
  expect([input.type, input.accept]).toEqual(["file", ".csv"]);
  expect(document.getElementById(input.getAttribute("aria-describedby") ?? "")?.textContent).toBe("A .csv file.");
});

test("a chosen file goes to onFile, and the input is cleared so the same file can be chosen again", () => {
  const onFile = vi.fn();
  render(<FileField label="Load a list" onFile={onFile} />);
  const file = new File(["a,b"], "list.csv");
  choose("Load a list", file);
  expect(onFile).toHaveBeenCalledWith(file);
  expect((screen.getByLabelText("Load a list") as HTMLInputElement).value).toBe("");
});

test("while onFile is on its way the field is busy, names the file, and takes no other file", async () => {
  let finish = () => {};
  const onFile = vi.fn(() => new Promise<void>((done) => (finish = done)));
  render(<FileField label="Load a list" onFile={onFile} />);
  choose("Load a list", new File([""], "first.csv"));
  expect(screen.getByRole("status").textContent).toBe("Reading first.csv…");
  expect(screen.getByLabelText("Load a list").getAttribute("aria-busy")).toBe("true");
  choose("Load a list", new File([""], "second.csv"));
  expect(onFile).toHaveBeenCalledOnce();
  await act(async () => finish());
  expect(screen.getByRole("status").textContent).toBe("");
  expect(screen.getByLabelText("Load a list").getAttribute("aria-busy")).toBeNull();
});

test("a file dropped on the box goes to onFile, and the box shows that a file is over it", () => {
  const onFile = vi.fn();
  const { container } = render(<FileField label="Load a list" onFile={onFile} />);
  const box = container.firstElementChild as HTMLElement;
  const file = new File([""], "dropped.csv");
  dragged("dragEnter", box, [file]);
  expect(box.dataset.over).toBe("");
  expect(dragged("dragOver", box, [file]).defaultPrevented).toBe(true);
  expect(dragged("drop", box, [file]).defaultPrevented).toBe(true);
  expect(onFile).toHaveBeenCalledWith(file);
  expect(box.dataset.over).toBeUndefined();
});

test("a disabled field has a disabled input and takes no dropped file", () => {
  const onFile = vi.fn();
  const { container } = render(<FileField label="Load a list" onFile={onFile} disabled />);
  expect((screen.getByLabelText("Load a list") as HTMLInputElement).disabled).toBe(true);
  const box = container.firstElementChild as HTMLElement;
  dragged("dragEnter", box, [new File([""], "x.csv")]);
  dragged("drop", box, [new File([""], "x.csv")]);
  expect(box.dataset.over).toBeUndefined();
  expect(onFile).not.toHaveBeenCalled();
});
