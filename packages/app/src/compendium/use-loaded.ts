// The load of a text file for a view (docs/design/compendium.md "The text of an entry"). The module imports no
// component, so that a builder form can use it without an import cycle through entry-parts.tsx.

import { useEffect, useRef, useState } from "react";

/**
 * What `load` gives once it resolves, or nothing while it loads, after a load that fails, or with no id. `id` names
 * what loads: a new id starts a new load.
 */
export function useLoaded<T>(id: string | undefined, load: () => Promise<T>): { value?: T; failed?: boolean } {
  const [state, setState] = useState<{ id?: string; value?: T; failed?: boolean }>({});
  const loader = useRef(load);
  loader.current = load;
  useEffect(() => {
    if (id === undefined) return;
    let current = true;
    loader.current().then(
      (value) => current && setState({ id, value }),
      () => current && setState({ id, failed: true }),
    );
    return () => {
      current = false;
    };
  }, [id]);
  return state.id === id ? state : {};
}
