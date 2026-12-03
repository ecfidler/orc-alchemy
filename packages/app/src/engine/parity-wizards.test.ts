// The parity test of the wizard goldens, which take the most time (test-parity.ts, ORC-65, ORC-378).
import { parityTests, SECOND_PART } from "./test-parity.ts";

parityTests((name) => name >= SECOND_PART);
