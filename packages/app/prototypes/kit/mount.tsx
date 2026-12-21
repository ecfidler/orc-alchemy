import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { framePayload, reportFrameState } from "./frame.tsx";
import { boot, loadComments, lockTheme } from "./host.ts";
import { ProtoApp } from "./ProtoApp.tsx";
import { VariantView } from "./state.tsx";
import { allVariants, definitionProblems, ProtoStore } from "./store.ts";
import type { PrototypeDefinition } from "./types.ts";

/** What `proto:check` reads from the page. */
declare global {
  interface Window {
    __proto?: { ready: boolean; variants: string[]; rounds: number };
  }
}

/**
 * Starts a prototype: the page with the prototype bar, or, inside the frame of the Phone view, only the variant.
 * Call it one time, from the main.tsx of the prototype.
 */
export function mountPrototype(definition: PrototypeDefinition) {
  const root = createRoot(document.getElementById("root")!);
  const problems = definitionProblems(definition);
  if (problems.length > 0) {
    root.render(
      <ul className="proto-error" role="alert">
        {problems.map((problem) => (
          <li key={problem}>{problem}</li>
        ))}
      </ul>,
    );
    return;
  }

  const payload = framePayload();
  if (payload) {
    const store = new ProtoStore({ [payload.variant]: payload.state });
    const variant = allVariants(definition).find((each) => each.id === payload.variant) ?? allVariants(definition)[0]!;
    lockTheme(payload.theme);
    reportFrameState(store, variant.id);
    root.render(
      <StrictMode>
        <div className="proto-stage" data-proto-stage="frame">
          <VariantView store={store} variant={variant} />
        </div>
      </StrictMode>,
    );
    return;
  }

  const themeLock = lockTheme("light");
  loadComments();
  const chrome = document.createElement("div");
  chrome.id = "proto-chrome";
  document.body.prepend(chrome);
  boot(definition.slug, (saved) => {
    const store = new ProtoStore(saved.states ?? {});
    root.render(
      <StrictMode>
        <ProtoApp definition={definition} store={store} saved={saved} chrome={chrome} themeLock={themeLock} />
      </StrictMode>,
    );
    window.__proto = { ready: true, variants: allVariants(definition).map((each) => each.id), rounds: definition.rounds?.length ?? 0 };
  });
}
