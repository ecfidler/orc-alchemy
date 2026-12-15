import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useRef, useState } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { AlertDialog, useConfirm } from "./AlertDialog.tsx";
import { answerConfirmDialog } from "./testing/index.ts";

afterEach(cleanup);

function Remove({ action, cancel }: { action?: string; cancel?: string }) {
  const [confirm, dialog] = useConfirm();
  const [answers, setAnswers] = useState<boolean[]>([]);
  return (
    <>
      <button onClick={async () => setAnswers([...answers, await confirm("Remove the row? This cannot be undone.", action, cancel)])}>Remove</button>
      <output>{answers.join(",")}</output>
      {dialog}
    </>
  );
}

test("the dialog asks the question, and the action answers yes", async () => {
  render(<Remove action="Remove row" />);
  expect(screen.queryByRole("alertdialog")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Remove" }));
  expect((await screen.findByRole("alertdialog")).className).toBe("ui-dialog");
  expect(await answerConfirmDialog("Remove row")).toBe("Remove the row? This cannot be undone.");
  expect(screen.getByRole("status").textContent).toBe("true");
});

test("Cancel answers no, and so does Escape", async () => {
  render(<Remove />);
  fireEvent.click(screen.getByRole("button", { name: "Remove" }));
  await answerConfirmDialog("Cancel");
  fireEvent.click(screen.getByRole("button", { name: "Remove" }));
  fireEvent.keyDown(await screen.findByRole("alertdialog"), { key: "Escape" });
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  expect(screen.getByRole("status").textContent).toBe("false,false");
});

test("the action is OK when no action is given, and Cancel has the focus", async () => {
  render(<Remove />);
  fireEvent.click(screen.getByRole("button", { name: "Remove" }));
  await screen.findByRole("button", { name: "OK" });
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("button", { name: "Cancel" })));
});

test("the cancel button takes the name that the question gives", async () => {
  render(<Remove action="Leave" cancel="Stay" />);
  fireEvent.click(screen.getByRole("button", { name: "Remove" }));
  await screen.findByRole("alertdialog");
  expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
  await answerConfirmDialog("Stay");
  expect(screen.getByRole("status").textContent).toBe("false");
});

test("an unmount answers an open question with no", async () => {
  let answer: Promise<boolean> | undefined;
  function Asker() {
    const [confirm, dialog] = useConfirm();
    return (
      <>
        <button onClick={() => (answer = confirm("Go on?"))}>Ask</button>
        {dialog}
      </>
    );
  }
  const { unmount } = render(<Asker />);
  fireEvent.click(screen.getByRole("button", { name: "Ask" }));
  await screen.findByRole("alertdialog");
  unmount();
  expect(await answer).toBe(false);
});

test("closing the dialog gives the focus back to the button that opened it", async () => {
  render(<Remove />);
  const remove = screen.getByRole("button", { name: "Remove" });
  remove.focus();
  fireEvent.click(remove);
  await answerConfirmDialog("Cancel");
  await waitFor(() => expect(document.activeElement).toBe(remove));
});

test("AlertDialog alone is named by its message and reports each answer", async () => {
  const answer = vi.fn();
  render(<AlertDialog open message="Clear the list?" action="Clear" onAnswer={answer} />);
  const dialog = await screen.findByRole("alertdialog", { name: "Clear the list?" });
  fireEvent.click(within(dialog).getByRole("button", { name: "Clear" }));
  fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
  expect(answer.mock.calls).toEqual([[true], [false]]);
});

test("a body shows below the question and describes the dialog, and confirm gives it", async () => {
  function Ask() {
    const [confirm, dialog] = useConfirm();
    return (
      <>
        <button
          onClick={() =>
            confirm("Clear the list?", "Clear", undefined, {
              body: (
                <ul>
                  <li>Apples</li>
                  <li>Pears</li>
                </ul>
              ),
            })
          }
        >
          Ask
        </button>
        {dialog}
      </>
    );
  }
  render(<Ask />);
  fireEvent.click(screen.getByRole("button", { name: "Ask" }));
  const dialog = await screen.findByRole("alertdialog", { name: "Clear the list?" });
  const body = document.getElementById(dialog.getAttribute("aria-describedby") ?? "");
  expect(body?.className).toBe("ui-dialog-body");
  expect(
    within(body!)
      .getAllByRole("listitem")
      .map((item) => item.textContent),
  ).toEqual(["Apples", "Pears"]);
  expect(await answerConfirmDialog("Clear")).toBe("Clear the list?");
});

test("with no body, the dialog has no description", async () => {
  render(<AlertDialog open message="Clear the list?" action="Clear" onAnswer={() => {}} />);
  const dialog = await screen.findByRole("alertdialog");
  expect(dialog.querySelector(".ui-dialog-body")).toBeNull();
});

test("with finalFocus, the focus goes there when the dialog closes", async () => {
  function Ask() {
    const [confirm, dialog] = useConfirm();
    const target = useRef<HTMLInputElement>(null);
    return (
      <>
        <input ref={target} aria-label="Target" />
        <button onClick={() => confirm("Go on?", "Go", undefined, { finalFocus: target })}>Ask</button>
        {dialog}
      </>
    );
  }
  render(<Ask />);
  const ask = screen.getByRole("button", { name: "Ask" });
  ask.focus();
  fireEvent.click(ask);
  await answerConfirmDialog("Cancel");
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "Target" })));
});

test("the action is the solid button, or the cancel button when the question says so (ORC-489)", async () => {
  function Ask() {
    const [confirm, dialog] = useConfirm();
    return (
      <>
        <button onClick={() => confirm("Delete the row?", "Delete")}>Delete</button>
        <button onClick={() => confirm("Leave the page?", "Leave", "Stay", { strong: "cancel" })}>Leave</button>
        {dialog}
      </>
    );
  }
  render(<Ask />);
  const variants = async (button: string) => {
    fireEvent.click(screen.getByRole("button", { name: button }));
    const buttons = within(await screen.findByRole("alertdialog")).getAllByRole("button");
    const found = buttons.map((b) => [b.textContent, b.dataset.variant]);
    fireEvent.click(buttons[0]!);
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    return found;
  };
  expect(await variants("Delete")).toEqual([
    ["Cancel", "ghost"],
    ["Delete", "solid"],
  ]);
  expect(await variants("Leave")).toEqual([
    ["Stay", "solid"],
    ["Leave", "ghost"],
  ]);
});

test("the action has the check icon, or the icon that the question gives (ORC-489)", async () => {
  function Ask() {
    const [confirm, dialog] = useConfirm();
    return (
      <>
        <button onClick={() => confirm("Keep the row?", "Keep")}>Keep</button>
        <button onClick={() => confirm("Delete the row?", "Delete", undefined, { actionIcon: "trash" })}>Delete</button>
        {dialog}
      </>
    );
  }
  render(<Ask />);
  const icon = async (button: string) => {
    fireEvent.click(screen.getByRole("button", { name: button }));
    const action = within(await screen.findByRole("alertdialog")).getByRole("button", { name: button });
    const name = action.querySelector("[data-icon]")?.getAttribute("data-icon");
    fireEvent.click(action);
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    return name;
  };
  expect(await icon("Keep")).toBe("check");
  expect(await icon("Delete")).toBe("trash");
});
