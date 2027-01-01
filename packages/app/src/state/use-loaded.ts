// The load of content for a component: a lazy file of the engine, and the packs that this browser stores. The creatures
// (use-monsters.ts) and the index of the Compendium (compendium/use-compendium.ts) use it.
import { useEffect, useState } from "react";
import { restorePacks } from "./homebrew.ts";

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/**
 * What `load` gives, or undefined until it loads and the stored packs are back. A load that fails gives the problem, which
 * starts with `failed`, and `retry` tries again. With `wanted` false, nothing loads. `load` runs at the start and at each
 * new attempt, so a new function alone does not load again.
 */
export function useLoaded<T>(load: () => Promise<T>, failed: string, wanted: boolean) {
  const [loaded, setLoaded] = useState<T>();
  const [problem, setProblem] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new attempt runs the load again.
  useEffect(() => {
    if (!wanted) return;
    let current = true;
    setProblem(null);
    const restored = restorePacks().catch((e) => {
      if (current) setProblem(`The stored homebrew could not be read from this browser: ${message(e)}`);
    });
    Promise.all([load(), restored]).then(
      ([content]) => current && setLoaded(() => content),
      (e) => current && setProblem(`${failed}: ${message(e)}`),
    );
    return () => {
      current = false;
    };
  }, [attempt, wanted]);
  return { loaded, problem, retry: () => setAttempt((n) => n + 1) };
}
