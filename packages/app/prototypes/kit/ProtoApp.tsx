import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { PhoneFrame } from "./frame.tsx";
import { keep, lockTheme, type Saved, type Theme, type View } from "./host.ts";
import { NotePanel } from "./NotePanel.tsx";
import { AppProviders, VariantErrorBoundary, VariantScopeProvider } from "./state.tsx";
import { allVariants, hashOf, noteText, type ProtoStore, parseHash } from "./store.ts";
import type { PrototypeDefinition, Variant } from "./types.ts";

/** The width below which the window is already a phone: the Phone view is not needed (the app's own breakpoint). */
const NARROW = "(max-width: 719.98px)";

function useNarrow() {
  const subscribe = useCallback((listener: () => void) => {
    const query = matchMedia(NARROW);
    query.addEventListener("change", listener);
    return () => query.removeEventListener("change", listener);
  }, []);
  return useSyncExternalStore(subscribe, () => matchMedia(NARROW).matches);
}

/**
 * Applies the hash: the variant it names, and its named start state if it names one. A named state applies one time:
 * the hash then names only the variant, so a reload keeps what the viewer did. `started` keeps the name for "Start
 * again".
 */
function readHash(definition: PrototypeDefinition, store: ProtoStore, started: Record<string, string>): Variant {
  const { variant, state } = parseHash(location.hash, allVariants(definition));
  if (state) {
    store.replace(variant.id, structuredClone(variant.states![state]!));
    started[variant.id] = state;
    history.replaceState(null, "", hashOf(variant.id));
  }
  return variant;
}

/**
 * The page of a prototype: the prototype bar, the notes and the current variant, on the desktop or in the Phone view.
 * The bar and the notes go in `chrome`, an element before the app root: a modal dialog of a variant then does not
 * cover them.
 */
export function ProtoApp({ definition, store, saved, chrome }: { definition: PrototypeDefinition; store: ProtoStore; saved: Saved; chrome: HTMLElement }) {
  const started = useRef<Record<string, string>>({});
  const [variant, setVariant] = useState(() => readHash(definition, store, started.current));
  const [theme, setTheme] = useState<Theme>(saved.theme ?? "light");
  const [view, setView] = useState<View>(saved.view ?? "desktop");
  const [run, setRun] = useState(0);
  const [noting, setNoting] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const narrow = useNarrow();
  const phone = view === "phone" && !narrow;

  // The kit owns the theme: the observer of lockTheme puts it back when the Artifact viewer changes it.
  const themeRef = useRef(theme);
  themeRef.current = theme;
  useEffect(() => lockTheme(() => themeRef.current), []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    const onHash = () => {
      setVariant(readHash(definition, store, started.current));
      setRun((count) => count + 1);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [definition, store]);

  // Keeps the state of the variants, the theme and the view through a reload.
  useEffect(() => {
    const save = () => keep(definition.slug, () => ({ states: store.all(), theme, view }));
    save();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unsubscribe = store.subscribe(() => {
      clearTimeout(timer);
      timer = setTimeout(save, 200);
    });
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, [definition.slug, store, theme, view]);

  useEffect(() => {
    document.title = `${definition.title} (prototype)`;
  }, [definition.title]);

  const choose = (next: Variant) => {
    if (next.id === variant.id) return;
    location.hash = hashOf(next.id);
  };

  const startAgain = () => {
    const state = started.current[variant.id];
    store.replace(variant.id, state ? structuredClone(variant.states![state]!) : {});
    setRun((count) => count + 1);
  };

  const compose = (note: string) =>
    noteText({ definition, variant, theme: theme === "light" ? "Light" : "Dark", view: phone ? "Phone 390px" : "Desktop", state: store.get(variant.id), note });

  const content = (
    <VariantScopeProvider store={store} variant={variant.id}>
      <VariantErrorBoundary key={`${variant.id}:${run}`}>
        <AppProviders>{variant.render()}</AppProviders>
      </VariantErrorBoundary>
    </VariantScopeProvider>
  );

  return (
    <>
      {createPortal(
        <>
          <header className="proto-bar">
            <p className="proto-title">
              <b>{definition.title}</b> <span>{definition.ticket} prototype</span>
            </p>
            <nav className="proto-groups" aria-label="Variants">
              {definition.groups.map((group) => (
                <div className="proto-group" key={group.label} role="group" aria-label={group.label}>
                  <span>{group.label}</span>
                  {group.variants.map((each) => (
                    <button
                      type="button"
                      key={each.id}
                      className={each.today ? "proto-chip today" : "proto-chip"}
                      aria-pressed={each.id === variant.id}
                      data-proto-variant={each.id}
                      onClick={() => choose(each)}
                    >
                      {each.label}
                    </button>
                  ))}
                </div>
              ))}
            </nav>
            <div className="proto-tools">
              <Switch label="Theme" value={theme} options={{ light: "Light", dark: "Dark" }} onChange={setTheme} />
              {!narrow && <Switch label="View" value={view} options={{ desktop: "Desktop", phone: "Phone" }} onChange={setView} />}
              <button type="button" className="proto-button" onClick={startAgain}>
                Start again
              </button>
              <button type="button" className="proto-button solid" aria-expanded={noting} onClick={() => setNoting((open) => !open)}>
                Note on this variant
              </button>
            </div>
          </header>
          <div className="proto-notes">
            <p>
              <b>Question.</b> {definition.question}
            </p>
            {variant.note && (
              <p>
                <b>{variant.today ? "Today." : `${variant.label}.`}</b> {variant.note}
              </p>
            )}
            {noting && (
              <NotePanel variantLabel={variant.label} compose={compose} anchor={() => stage.current ?? document.body} onClose={() => setNoting(false)} />
            )}
          </div>
        </>,
        chrome,
      )}
      <div className="proto-stage" ref={stage} data-proto-stage={phone ? "phone" : "desktop"}>
        {phone ? <PhoneFrame store={store} variant={variant.id} theme={theme} run={run} /> : content}
      </div>
    </>
  );
}

function Switch<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: Record<T, string>; onChange: (value: T) => void }) {
  return (
    <div className="proto-switch" role="group" aria-label={label}>
      {(Object.keys(options) as T[]).map((key) => (
        <button type="button" key={key} aria-pressed={key === value} data-proto-option={key} onClick={() => onChange(key)}>
          {options[key]}
        </button>
      ))}
    </div>
  );
}
