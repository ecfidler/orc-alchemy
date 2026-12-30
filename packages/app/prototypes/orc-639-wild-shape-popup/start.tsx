// PROTOTYPE (ORC-639), throwaway: the start values of a variant, by the key of useProtoState.
import { createContext, type ReactNode, useContext } from "react";
import { useProtoState } from "../kit/index.ts";
import type { VariantState } from "../kit/types.ts";

const Start = createContext<VariantState>({});

export const StartWith = ({ values, children }: { values: VariantState; children: ReactNode }) => <Start.Provider value={values}>{children}</Start.Provider>;

/** useProtoState, with the start value of the variant when it has one. */
export function useStart<T>(key: string, initial: T) {
  const start = useContext(Start);
  return useProtoState<T>(key, (key in start ? start[key] : initial) as T);
}
