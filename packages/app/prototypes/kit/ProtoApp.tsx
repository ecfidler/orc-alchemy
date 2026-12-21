import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { PhoneFrame } from "./frame.tsx";
import { keep, type Saved, type ThemeLock } from "./host.ts";
import { NotePanel } from "./NotePanel.tsx";
import { RoundPanel } from "./RoundPanel.tsx";
import { counts, NO_ANSWERS } from "./rounds.ts";
import { VariantView } from "./state.tsx";
import { allVariants, hashOf, noteText, type ProtoStore, parseHash } from "./store.ts";
import { type PrototypeDefinition, THEME_LABEL, type Theme, type Variant, VIEW_LABEL, type View } from "./types.ts";
import { useRounds } from "./useRounds.ts";

/** The width below which the window is already a phone: the Phone view is not needed (the app's own breakpoint). */
const NARROW = "(max-width: 719.98px)";
/** The width from which the Questions panel goes beside the page, not over it (proto.css). */
const SIDE_BY_SIDE = "(min-width: 1100px)";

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
 * again". With `keepState`, the named state does not apply: the page reloads for a new Artifact version, whose
 * address can still have the old hash.
 */
function readHash(definition: PrototypeDefinition, store: ProtoStore, started: Record<string, string>, keepState = false): Variant {
  const { variant, state } = parseHash(location.hash, allVariants(definition));
  if (state && !keepState) {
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
export function ProtoApp({
  definition,
  store,
  saved,
  chrome,
  themeLock,
}: {
  definition: PrototypeDefinition;
  store: ProtoStore;
  saved: Saved;
  chrome: HTMLElement;
  themeLock: ThemeLock;
}) {
  const started = useRef<Record<string, string>>({});
  const [variant, setVariant] = useState(() => readHash(definition, store, started.current, saved.fromHot));
  const [theme, setTheme] = useState<Theme>("light");
  const [view, setView] = useState<View>(saved.view ?? "desktop");
  const [run, setRun] = useState(0);
  const [noting, setNoting] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const narrow = useNarrow();
  const phone = view === "phone" && !narrow;
  const rounds = useRounds(definition.slug, definition.rounds ?? []);
  const [asking, setAsking] = useState<boolean | null>(null);
  const { firstOpen } = rounds;
  // The panel opens by itself while a round is not sent, until the viewer opens or closes it.
  const panelOpen = rounds.rounds.length > 0 && (asking ?? !!firstOpen);
  const labels = Object.fromEntries(allVariants(definition).map((each) => [each.id, each.label]));
  const tally = firstOpen ? counts(firstOpen, rounds.answers[firstOpen.id] ?? NO_ANSWERS) : null;
  const knownRounds = useRef(new Set<string>());

  // A new round that the thread writes while the page is open opens the panel again.
  const roundIds = rounds.rounds.map((round) => round.id).join("\n");
  useEffect(() => {
    const ids = roundIds ? roundIds.split("\n") : [];
    const fresh = ids.some((id) => !knownRounds.current.has(id));
    for (const id of ids) knownRounds.current.add(id);
    if (fresh) setAsking(null);
  }, [roundIds]);

  useEffect(() => {
    if (panelOpen) document.body.dataset.protoPanel = "";
    else delete document.body.dataset.protoPanel;
  }, [panelOpen]);

  useEffect(() => themeLock.set(theme), [themeLock, theme]);

  useEffect(() => {
    const onHash = () => {
      setVariant(readHash(definition, store, started.current));
      setRun((count) => count + 1);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [definition, store]);

  // Keeps the state of the variants and the view through a reload.
  useEffect(() => {
    const save = () => keep(definition.slug, () => ({ states: store.all(), view }));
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
  }, [definition.slug, store, view]);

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

  const compose = (note: string) => noteText({ definition, variant, theme, view: phone ? "phone" : "desktop", state: store.get(variant.id), note });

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
              <Switch label="Theme" value={theme} options={THEME_LABEL} onChange={setTheme} />
              {!narrow && <Switch label="View" value={view} options={VIEW_LABEL} onChange={setView} />}
              <button type="button" className="proto-button" onClick={startAgain}>
                Start again
              </button>
              <button type="button" className="proto-button solid" aria-expanded={noting} onClick={() => setNoting((open) => !open)}>
                Note on this variant
              </button>
              {rounds.rounds.length > 0 && (
                <button type="button" className="proto-button solid" aria-expanded={panelOpen} onClick={() => setAsking(!panelOpen)}>
                  Questions{tally ? ` ${tally.done}/${tally.total}` : ""}
                </button>
              )}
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
          {panelOpen && (
            <RoundPanel
              rounds={rounds.rounds}
              answers={rounds.answers}
              setAnswer={rounds.setAnswer}
              send={(round, anchor) => {
                // The panel stays open after the send, so that the viewer sees the result.
                setAsking(true);
                return rounds.send(round, anchor);
              }}
              notify={rounds.notify}
              saveFailed={rounds.saveFailed}
              links={{
                current: variant.id,
                labels,
                show: (id) => {
                  location.hash = hashOf(id);
                  // Below this width the panel covers the page: close it, so that the variant shows.
                  if (!matchMedia(SIDE_BY_SIDE).matches) setAsking(false);
                },
              }}
              onClose={() => setAsking(false)}
            />
          )}
        </>,
        chrome,
      )}
      <div className="proto-stage" ref={stage} data-proto-stage={phone ? "phone" : "desktop"}>
        {phone ? (
          <PhoneFrame store={store} variant={variant.id} theme={theme} run={run} />
        ) : (
          <VariantView key={`${variant.id}:${run}`} store={store} variant={variant} />
        )}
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
