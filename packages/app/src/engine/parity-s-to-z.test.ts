// The parity test of the goldens from "s": the casters, which take the most time (test-parity.ts, ORC-65, ORC-378).
import { parityTests, SECOND_PART } from "./test-parity.ts";

parityTests((name) => name >= SECOND_PART);
