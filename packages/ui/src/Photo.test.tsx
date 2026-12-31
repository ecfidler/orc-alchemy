import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { Photo } from "./Photo.tsx";

afterEach(cleanup);

const photo = (container: HTMLElement) => container.querySelector("figure")!;
const image = (container: HTMLElement) => container.querySelector("img")!;

test("the photo shows after its image loads, with its caption, and a screen reader does not see it", () => {
  const { container } = render(<Photo image="one.png" caption="Mira" />);
  expect(photo(container).hidden).toBe(true);
  fireEvent.load(image(container));
  expect(photo(container).hidden).toBe(false);
  expect(photo(container).textContent).toBe("Mira");
  expect(photo(container).getAttribute("aria-hidden")).toBe("true");
});

test("an image that does not load gives no photo, also in place of one that did", () => {
  const { container, rerender } = render(<Photo image="one.png" />);
  fireEvent.load(image(container));
  rerender(<Photo image="two.png" />);
  expect(photo(container).hidden).toBe(true);
  fireEvent.error(image(container));
  expect(container.innerHTML).toBe("");
  // Another image gets its own try.
  rerender(<Photo image="three.png" />);
  fireEvent.load(image(container));
  expect(photo(container).hidden).toBe(false);
});

test("the fallback shows only when the image does not load, and a small photo has no caption", () => {
  const { container } = render(<Photo image="one.png" size="small" fallback={<b>No image</b>} />);
  expect(container.querySelector("figcaption")).toBeNull();
  expect(container.textContent).toBe("");
  fireEvent.error(image(container));
  expect(container.innerHTML).toBe("<b>No image</b>");
});

test("only a taped photo has a strip of tape", () => {
  const { container, rerender } = render(<Photo image="one.png" taped />);
  expect(container.querySelector<HTMLElement>(".ui-tape")!.style.getPropertyValue("--tape-width")).toBe("60px");
  rerender(<Photo image="one.png" />);
  expect(container.querySelector(".ui-tape")).toBeNull();
});
