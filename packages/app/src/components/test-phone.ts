// A test helper for the phone layout (ORC-501): it makes the window of a test a phone.
import { vi } from "vitest";

/** Makes the window a phone: 600px and less. */
export const asPhone = () =>
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query === "(max-width: 600px)", addEventListener() {}, removeEventListener() {} }));
