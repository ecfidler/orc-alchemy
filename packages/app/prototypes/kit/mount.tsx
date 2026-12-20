import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { framePayload, reportFrameState } from "./frame.tsx";
import { boot, loadComments, lockTheme } from "./host.ts";
import { ProtoApp } from "./ProtoApp.tsx";
import { AppProviders, VariantErrorBoundary, VariantScopeProvider } from "./state.tsx";
import { allVariants, definitionProblems, ProtoStore } from "./store.ts";
import type { PrototypeDefinition } from "./types.ts";

/** What `proto:check` reads from the page. */
declare global {
  interface Window {
    __proto?: { ready: boolean; variants: string[] };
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
    lockTheme(() => payload.theme);
    reportFrameState(store, variant.id);
    root.render(
      <StrictMode>
        <div className="proto-stage" data-proto-stage="frame">
          <VariantScopeProvider store={store} variant={variant.id}>
            <VariantErrorBoundary>
              <AppProviders>{variant.render()}</AppProviders>
            </VariantErrorBoundary>
          </VariantScopeProvider>
        </div>
      </StrictMode>,
    );
    return;
  }

  loadComments();
  const chrome = document.createElement("div");
  chrome.id = "proto-chrome";
  document.body.prepend(chrome);
  boot(definition.slug, (saved) => {
    const store = new ProtoStore(saved.states ?? {});
    root.render(
      <StrictMode>
        <ProtoApp definition={definition} store={store} saved={saved} chrome={chrome} />
      </StrictMode>,
    );
    window.__proto = { ready: true, variants: allVariants(definition).map((each) => each.id) };
  });
}
