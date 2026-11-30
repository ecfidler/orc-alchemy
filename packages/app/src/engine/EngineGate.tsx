import { type ReactNode, useEffect, useState } from "react";
import { loadEngine } from "./engine.ts";
import { preloadSheetContent } from "./sheet-content.ts";

/**
 * Shows a splash until the engine chunk has loaded, then renders its children. It waits also for the SRD names and
 * weapon dice of the sheet (ORC-105), so that a sheet does not show its names from the keys first; a failure of that
 * load does not stop the app.
 */
export function EngineGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    Promise.all([loadEngine(), preloadSheetContent()]).then(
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
