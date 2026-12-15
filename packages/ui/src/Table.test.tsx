import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { Table, type TableColumn } from "./Table.tsx";

afterEach(cleanup);

type Fruit = { name: string; color: string; price: number; stock: number };
const fruits: Fruit[] = [
  { name: "Apple", color: "Red", price: 2, stock: 40 },
  { name: "Banana", color: "Yellow", price: 1, stock: 12 },
];

const columns: TableColumn<Fruit>[] = [
  { key: "name", heading: "Name", cell: (fruit) => <a href={`#${fruit.name}`}>{fruit.name}</a>, sortable: true },
  { key: "color", heading: "Color", cell: (fruit) => fruit.color, sortable: true, hideNarrow: true },
  { key: "price", heading: "Price", cell: (fruit) => fruit.price, align: "end" },
];

const texts = (elements: HTMLElement[]) => elements.map((element) => element.textContent);

test("a real table: column headings, and the first cell of each row is the row heading", () => {
  render(<Table aria-label="Fruits" columns={columns} rows={fruits} rowKey={(fruit) => fruit.name} />);
  const table = screen.getByRole("table", { name: "Fruits" });
  expect(texts(within(table).getAllByRole("columnheader"))).toEqual(["Name", "Color", "Price"]);
  expect(texts(within(table).getAllByRole("rowheader"))).toEqual(["Apple", "Banana"]);
  expect(within(table).getByRole("link", { name: "Apple" })).toBeTruthy();
  const [, apple] = within(table).getAllByRole("row");
  expect(texts(within(apple).getAllByRole("cell"))).toEqual(["Red", "2"]);
  // The hidden column and the number column are marked for the styles.
  expect(within(apple).getByText("Red").dataset.hideNarrow).toBe("true");
  expect(within(apple).getByText("2").dataset.align).toBe("end");
});

test("a heading that sorts is a button; the sorted column has aria-sort and a click gives the next sort", () => {
  const onSort = vi.fn();
  const { rerender } = render(
    <Table
      aria-label="Fruits"
      columns={columns}
      rows={fruits}
      rowKey={(fruit) => fruit.name}
      sort={{ column: "name", direction: "ascending" }}
      onSort={onSort}
    />,
  );
  const [name, color, price] = screen.getAllByRole("columnheader");
  expect(name.getAttribute("aria-sort")).toBe("ascending");
  expect(color.hasAttribute("aria-sort")).toBe(false);
  expect(within(price).queryByRole("button")).toBeNull();
  // Each sort heading has the place of the mark; only the sorted one shows it.
  expect(name.querySelector(".ui-table-sort-mark svg")?.getAttribute("data-icon")).toBe("up");
  expect(color.querySelector(".ui-table-sort-mark")?.childElementCount).toBe(0);

  fireEvent.click(within(name).getByRole("button", { name: "Name" }));
  expect(onSort).toHaveBeenLastCalledWith({ column: "name", direction: "descending" });
  fireEvent.click(within(color).getByRole("button", { name: "Color" }));
  expect(onSort).toHaveBeenLastCalledWith({ column: "color", direction: "ascending" });

  rerender(
    <Table
      aria-label="Fruits"
      columns={columns}
      rows={fruits}
      rowKey={(fruit) => fruit.name}
      sort={{ column: "name", direction: "descending" }}
      onSort={onSort}
    />,
  );
  expect(screen.getAllByRole("columnheader")[0].getAttribute("aria-sort")).toBe("descending");
  fireEvent.click(screen.getByRole("button", { name: "Name" }));
  expect(onSort).toHaveBeenLastCalledWith({ column: "name", direction: "ascending" });
});

test("a group heading is over its columns, and a column with no group has its heading over the two rows", () => {
  const grouped: TableColumn<Fruit>[] = [
    { key: "name", heading: "Name", cell: (fruit) => fruit.name },
    { key: "price", heading: "Price", cell: (fruit) => fruit.price, group: "Shop" },
    { key: "stock", heading: "Stock", cell: (fruit) => fruit.stock, group: "Shop" },
    { key: "color", heading: "Color", cell: (fruit) => fruit.color },
  ];
  render(<Table aria-label="Fruits" columns={grouped} rows={fruits} rowKey={(fruit) => fruit.name} />);
  const [top, second] = screen.getAllByRole("row");
  const tops = Array.from(top.children) as HTMLTableCellElement[];
  expect(tops.map((cell) => [cell.textContent, cell.getAttribute("scope"), cell.colSpan, cell.rowSpan])).toEqual([
    ["Name", "col", 1, 2],
    ["Shop", "colgroup", 2, 1],
    ["Color", "col", 1, 2],
  ]);
  expect(texts(within(second).getAllByRole("columnheader"))).toEqual(["Price", "Stock"]);
  expect(texts(within(screen.getAllByRole("row")[2]).getAllByRole("cell"))).toEqual(["2", "40", "Red"]);
});

test("a table with no group has one heading row", () => {
  render(<Table aria-label="Fruits" columns={columns} rows={fruits} rowKey={(fruit) => fruit.name} />);
  const head = screen.getByRole("table").querySelector("thead")!;
  expect(head.rows.length).toBe(1);
  expect(head.rows[0].cells[0].rowSpan).toBe(1);
});

test("the scroll box is a region named as the table and takes the focus; without scroll the box is plain", () => {
  const { rerender } = render(
    <>
      <h2 id="fruits">Fruits</h2>
      <Table aria-labelledby="fruits" scroll columns={columns} rows={fruits} rowKey={(fruit) => fruit.name} />
    </>,
  );
  const box = screen.getByRole("region", { name: "Fruits" });
  expect(box.tabIndex).toBe(0);
  expect(box.dataset.scroll).toBe("");
  expect(within(box).getByRole("table", { name: "Fruits" })).toBeTruthy();

  rerender(<Table aria-label="Fruits" columns={columns} rows={fruits} rowKey={(fruit) => fruit.name} />);
  expect(screen.queryByRole("region")).toBeNull();
  expect(screen.getByRole("table").parentElement!.hasAttribute("tabindex")).toBe(false);
});

test("a column that fits its content is marked for the styles, and a column can have a width (ORC-491)", () => {
  render(
    <Table
      aria-label="Fruits"
      columns={[
        { key: "name", heading: "Name", cell: (fruit: (typeof fruits)[number]) => fruit.name },
        { key: "color", heading: "Color", cell: (fruit) => fruit.color, width: "9rem" },
        { key: "price", heading: "Price", cell: (fruit) => fruit.price, fit: true },
      ]}
      rows={fruits}
      rowKey={(fruit) => fruit.name}
    />,
  );
  const table = screen.getByRole("table", { name: "Fruits" });
  expect(within(table).getByRole("columnheader", { name: "Price" }).dataset.fit).toBe("true");
  expect(within(table).getByRole("columnheader", { name: "Color" }).style.width).toBe("9rem");
  const [, apple] = within(table).getAllByRole("row");
  expect(within(apple).getByText("2").dataset.fit).toBe("true");
  expect(within(apple).getByText("Red").dataset.fit).toBeUndefined();
  const css = readFileSync(join(import.meta.dirname, "table.css"), "utf8");
  expect(css).toMatch(/\.ui-table :is\(th, td\):where\(\[data-fit\]\) \{\s*width: 1%;\s*padding-left: 16px;\s*white-space: nowrap;/);
});

// jsdom does not lay out, so these read the rules of the styles.
test("in a scroll box the first column stays in place on an opaque fill, and a narrow box hides its columns", () => {
  const css = readFileSync(join(import.meta.dirname, "table.css"), "utf8");
  const block = (selector: string) => {
    const start = css.indexOf(`${selector} {`);
    if (start < 0) throw new Error(`table.css has no block ${selector}`);
    return css.slice(start, css.indexOf("}", start));
  };
  const first = block(".ui-table-box:where([data-scroll]) :where(thead tr:first-child, tbody tr) > :first-child");
  expect(first).toContain("position: sticky;");
  expect(first).toContain("left: 0;");
  expect(first).toContain("background: var(--paper);");
  expect(block(".ui-table-box:where([data-scroll])")).toContain("overflow-x: auto;");
  expect(css).toMatch(/@container ui-table \(max-width: 559\.98px\) \{\s*\.ui-table \[data-hide-narrow\] \{\s*display: none;/);
});
