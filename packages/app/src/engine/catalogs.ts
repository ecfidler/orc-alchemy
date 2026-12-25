// The lists of the SRD 5.1 catalogs, such as the skills and the damage types. They come from the content of the 2014
// engine, thus a reader calls srdCatalogs() below EngineGate, and not when its module loads.
import { engine2014 } from "./engine-2014.ts";

/** A function that makes its value at the first call, and gives the same value at each later one. */
export function once<T>(make: () => T): () => T {
  let made: { value: T } | undefined;
  return () => {
    made ??= { value: make() };
    return made.value;
  };
}

/** The catalogs of the SRD alone, without a pack. Do not change them. */
export const srdCatalogs = once(() => engine2014().srd51Catalogs(engine2014().contentFor2014()));
