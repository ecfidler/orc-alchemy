// The reader of the responses of the old server, against the recorded
// answers of the compiled 2014 engine. Spec: docs/design/2014-engine.md
// ("Legacy DMV character and magic-item import/export").

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { EdnParseError } from "../edn/index.ts";
import { recordedOracle } from "./recorded-oracle.ts";
import { readServerEdn } from "./server-edn.ts";
import { CUSTOM_ITEMS_EDN } from "./testing.ts";

const CHARACTER_EDN = readFileSync(new URL("fighter-1.server.edn", import.meta.url), "utf8");

const answer = recordedOracle("server-edn");

describe("readServerEdn", () => {
  it("reads the magic items and a character as the compiled engine does", () => {
    expect(readServerEdn(CUSTOM_ITEMS_EDN)).toEqual(answer("the magic items"));
    expect(readServerEdn(CUSTOM_ITEMS_EDN)).toHaveLength(4);
    expect(readServerEdn(CHARACTER_EDN)).toEqual(answer("the character"));
    expect(readServerEdn(CHARACTER_EDN)).toHaveLength(1);
  });

  it.each(["()", "[]", "{}", "[{:a (1 2) :b nil} {:c #{:d}}]", "{:a 1} trailing", "\uFEFF[{:a 1}]", '{:at #inst "2020-01-01T00:00:00.000-00:00"}'])(
    "reads %j as the compiled engine does",
    (text) => {
      expect(readServerEdn(text)).toEqual(answer(text));
    },
  );

  it.each(["nil", "3", '"text"', ":a", "#{1}"])("refuses %s, which is not a list, a vector or a map", (text) => {
    expect(() => readServerEdn(text)).toThrow("The server response is not an EDN list, vector or map.");
    expect(answer(text)).toEqual({ error: expect.any(String) });
  });

  it("refuses an entry that is not a map", () => {
    expect(() => readServerEdn("[{:a 1} nil]")).toThrow("Entry 2 of the server response is not a map.");
  });

  it("gives the line and the column of a syntax error", () => {
    const read = () => readServerEdn("[{:a 1}\n  {:b ]}]");
    expect(read).toThrow(EdnParseError);
    expect(read).toThrow(expect.objectContaining({ line: 2, column: 7 }));
  });
});
