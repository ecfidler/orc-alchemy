// The parity test of the goldens before "wizard" (test-parity.ts, ORC-65, ORC-378).
import { expect, test } from "vitest";
import { goldens, parityTests, SECOND_PART } from "./test-parity.ts";

test("all 14 goldens are here", () => expect(goldens).toHaveLength(14));

parityTests((name) => name < SECOND_PART);
