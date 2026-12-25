// The texts of the problems of a form (docs/design/homebrew-forms.md).
import { expect, test } from "vitest";
import { editor, fieldErrors, type ItemRecord, withValues } from "./fields.tsx";

const errorOf = (field: string, value: ItemRecord[string]) =>
  fieldErrors(withValues([{ path: [field], reason: "invalid" }], { [`~:${field}`]: value }), field, "Name")[0];

test("only a name or a key that is a text and starts with another character must start with a letter", () => {
  expect(["1 Rune", "~~x"].map((name) => errorOf("name", name))).toEqual(Array(2).fill("Name must start with a letter."));
  expect(errorOf("class", "~:9-lives")).toBe("Name must start with a letter.");
  for (const value of [5, true, null, {}, ["1"]]) expect(errorOf("name", value)).toBe("Name is not valid.");
  expect(errorOf("speed", "9")).toBe("Name is not valid.");
});

test("an editor reads only rows that are maps, at their own index, and a change writes a map in the place of another value", () => {
  let record: ItemRecord = { "~:traits": [null, { "~:name": "Gift" }], "~:spells": 5, "~:profs": "x" };
  const edit = () => editor(record, (next) => (record = next));
  expect(edit().rows("traits")).toEqual([{}, { "~:name": "Gift" }]);
  expect([edit().rows("spells"), edit().map("profs")]).toEqual([[], {}]);
  edit().set(["traits", 1, "name"], "Boon");
  edit().set(["spells", 0, "level"], 3);
  edit().set(["profs", "save", "con"], true);
  expect(record).toEqual({ "~:traits": [null, { "~:name": "Boon" }], "~:spells": [{ "~:level": 3 }], "~:profs": { "~:save": { "~:con": true } } });
});
