import { type ReactNode, useEffect, useState } from "react";
import { loadEngine2014 } from "./engine-2014.ts";

/** Shows a splash until the 2014 engine and its content have loaded, then renders its children. */
export function EngineGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    loadEngine2014().then(
      () => setState("ready"),
      () => setState("failed"),
    );
  }, []);

  if (state === "ready") return children;
  return (
    <div className="py-8 text-center">
      <p role="status">{state === "loading" ? "Loading the rules engine…" : "The rules engine failed to load. Reload the page to try again."}</p>
    </div>
  );
}
