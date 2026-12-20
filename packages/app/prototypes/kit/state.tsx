import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Component, createContext, type ReactNode, useCallback, useContext, useRef, useState, useSyncExternalStore } from "react";
import { MemoryRouter } from "react-router";
import type { ProtoStore } from "./store.ts";
import type { Variant } from "./types.ts";

type VariantScope = { store: ProtoStore; variant: string };

const Scope = createContext<VariantScope | null>(null);

/** Gives `useProtoState` the store and the variant that the children belong to. */
function VariantScopeProvider({ store, variant, children }: VariantScope & { children: ReactNode }) {
  return <Scope.Provider value={{ store, variant }}>{children}</Scope.Provider>;
}

/**
 * A state of the current variant, as `useState` gives it, but kept by the kit: it lasts through a switch of variant,
 * a reload and the Phone view, "Start again" clears it, a named start state sets it, and a note sends it. The value
 * must be plain JSON. Two calls with the same key in one variant share the value.
 */
export function useProtoState<T>(key: string, initial: T): [T, (next: T | ((previous: T) => T)) => void] {
  const scope = useContext(Scope);
  if (!scope) throw new Error("useProtoState works only inside a variant of mountPrototype.");
  const { store, variant } = scope;
  const subscribe = useCallback((listener: () => void) => store.subscribe(listener), [store]);
  const state = useSyncExternalStore(subscribe, () => store.get(variant));
  const value = (key in state ? state[key] : initial) as T;
  // The initial value counts only when the key has no value, as in useState. A ref, so a new `initial` on each
  // render does not make a new setter.
  const initialRef = useRef(initial);
  initialRef.current = initial;
  const set = useCallback(
    (next: T | ((previous: T) => T)) => {
      const current = store.get(variant);
      const previous = (key in current ? current[key] : initialRef.current) as T;
      store.set(variant, key, typeof next === "function" ? (next as (previous: T) => T)(previous) : next);
    },
    [store, variant, key],
  );
  return [value, set];
}

/**
 * The providers that app components expect: a router in memory, so a link does not leave the page, and a query
 * client. With them, a variant can show a real app component, for example the "Today" variant.
 */
function AppProviders({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={client}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  );
}

/** One variant with what it needs: its state, the app providers, and a boundary that shows its error in its place. */
export function VariantView({ store, variant }: { store: ProtoStore; variant: Variant }) {
  return (
    <VariantScopeProvider store={store} variant={variant.id}>
      <VariantErrorBoundary>
        <AppProviders>{variant.render()}</AppProviders>
      </VariantErrorBoundary>
    </VariantScopeProvider>
  );
}

/** Shows the error of one variant in its place, so that the bar and the other variants still work. */
class VariantErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="proto-error" role="alert">
        <b>This variant failed.</b> {this.state.error.message}
      </div>
    );
  }
}
