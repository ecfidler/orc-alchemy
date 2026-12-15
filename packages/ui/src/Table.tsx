import type { ReactNode } from "react";
import { Button } from "./Button.tsx";
import { PixelIcon } from "./Icon.tsx";

export type TableColumn<Row> = {
  /** The column's name for `sort` and `onSort`, and its React key. */
  key: string;
  /** The text of the column heading. It can hold a mark or a text for a screen reader. */
  heading: ReactNode;
  /** The content of the column's cell in a row: a text, a link, or any other part. */
  cell: (row: Row) => ReactNode;
  /**
   * The group heading above this column, for example "Per day". Columns with the same group must be next to each other:
   * they share one group heading. A column with no group has its heading over the two heading rows.
   */
  group?: string;
  /** The heading is a button that sorts the table by this column. */
  sortable?: boolean;
  /** "end" puts the heading and the cells at the right, with tabular digits, for numbers. "start" is the default. */
  align?: "start" | "end";
  /** The column does not show while the table's box is narrower than 560px. Do not hide the first column or a column in a group. */
  hideNarrow?: boolean;
  /** The heading and the cells stay on one line, for a short value such as a date or "12 kg". */
  nowrap?: boolean;
  /**
   * The column is as narrow as its content, on one line, and the other columns share the rest of the width. For a short
   * value or a control at the end of a row, for example a box or a Delete button. Thus the control keeps its place when
   * the rows change.
   */
  fit?: boolean;
  /**
   * The width of the column, a CSS length, for a column whose longest text is known. Thus the column keeps its width
   * when the rows change. A table that is too narrow can make the column narrower.
   */
  width?: string;
};

export type TableSort = { column: string; direction: "ascending" | "descending" };

export type TableProps<Row> = {
  columns: TableColumn<Row>[];
  /** The rows in the order to show. The table does not sort or filter them. */
  rows: Row[];
  /** A key for each row that does not change, for React. */
  rowKey: (row: Row) => string;
  /** The current sort. Its column has `aria-sort` and the sort mark. */
  sort?: TableSort;
  /**
   * A click on a heading that sorts. It gets the next sort: the reverse order for the sorted column, else ascending. The
   * owner sorts the rows and sets `sort`.
   */
  onSort?: (sort: TableSort) => void;
  /**
   * The table scrolls sideways in its box and the first column stays in place. The box takes the focus, so the arrow keys
   * scroll it, and it is a region with the name of the table.
   */
  scroll?: boolean;
  /**
   * The heading row stays at the top of the page while the page scrolls, for a long table. Not with `scroll`, whose box
   * is the scroll container, and not with group headings.
   */
  stickyHead?: boolean;
  /** Layout classes for the box of the table, for example a margin. */
  className?: string;
} & ({ "aria-label": string; "aria-labelledby"?: never } | { "aria-labelledby": string; "aria-label"?: never });

/**
 * A table of rows with column headings. The first cell of each row is the row heading. A heading can sort the table, a
 * group heading can go above some columns, a column can hide in a narrow box, and the table can scroll in its box with
 * its first column in place. Styles: `src/table.css`.
 */
export function Table<Row>({ columns, rows, rowKey, sort, onSort, scroll = false, stickyHead = false, className, ...name }: TableProps<Row>) {
  const grouped = columns.some((column) => column.group !== undefined);
  // The first heading row: a group heading for each run of columns with one group, and the heading of each other column.
  const top: ({ group: string; span: number } | TableColumn<Row>)[] = [];
  for (const column of columns) {
    const last = top.at(-1);
    if (column.group === undefined) top.push(column);
    else if (last && "span" in last && last.group === column.group) last.span++;
    else top.push({ group: column.group, span: 1 });
  }

  const heading = (column: TableColumn<Row>, rowSpan?: number) => {
    const sorted = sort?.column === column.key ? sort.direction : undefined;
    const mark = <span className="ui-table-sort-mark">{sorted && <PixelIcon name={sorted === "ascending" ? "up" : "down"} className="ui-icon-alone" />}</span>;
    return (
      <th
        key={column.key}
        scope="col"
        rowSpan={rowSpan}
        aria-sort={sorted}
        data-align={column.align}
        data-hide-narrow={column.hideNarrow || undefined}
        data-nowrap={column.nowrap || undefined}
        data-fit={column.fit || undefined}
        style={column.width === undefined ? undefined : { width: column.width }}
      >
        {column.sortable ? (
          <Button
            variant="plain"
            className="ui-table-sort"
            onClick={() => onSort?.({ column: column.key, direction: sorted === "ascending" ? "descending" : "ascending" })}
          >
            {column.align === "end" && mark}
            {column.heading}
            {column.align !== "end" && mark}
          </Button>
        ) : (
          column.heading
        )}
      </th>
    );
  };

  const table = (
    <table className="ui-table" data-sticky-head={stickyHead || undefined} {...name}>
      <thead>
        <tr>
          {top.map((part) =>
            "span" in part ? (
              <th key={`group-${part.group}`} scope="colgroup" colSpan={part.span} className="ui-table-group">
                {part.group}
              </th>
            ) : (
              heading(part, grouped ? 2 : undefined)
            ),
          )}
        </tr>
        {grouped && <tr>{columns.filter((column) => column.group !== undefined).map((column) => heading(column))}</tr>}
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={rowKey(row)}>
            {columns.map((column, i) => {
              const props = {
                "data-align": column.align,
                "data-hide-narrow": column.hideNarrow || undefined,
                "data-nowrap": column.nowrap || undefined,
                "data-fit": column.fit || undefined,
              };
              return i === 0 ? (
                <th key={column.key} scope="row" {...props}>
                  {column.cell(row)}
                </th>
              ) : (
                <td key={column.key} {...props}>
                  {column.cell(row)}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );

  // The box is always there: it is the container that a narrow column measures.
  const box = className ? `ui-table-box ${className}` : "ui-table-box";
  return scroll ? (
    // A box that scrolls takes the focus, so a keyboard can scroll it; a region with a name is a valid focus stop.
    // biome-ignore lint/a11y/noNoninteractiveTabindex: a box that scrolls must take the focus, or a keyboard cannot scroll it.
    <div className={box} data-scroll="" role="region" tabIndex={0} {...name}>
      {table}
    </div>
  ) : (
    <div className={box}>{table}</div>
  );
}
