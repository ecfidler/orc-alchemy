import { useEffect, useMemo, useRef } from "react";
import type { Theme } from "./host.ts";
import type { ProtoStore } from "./store.ts";
import type { VariantState } from "./types.ts";

/** The width of the Phone view, the width of the phone screenshots in this project. */
export const PHONE_WIDTH = 390;

const NAME_PREFIX = "proto-frame:";
const MESSAGE = "proto-frame-state";

/** What the page gives to the frame of the Phone view, in the name of the frame. */
export type FramePayload = { variant: string; theme: Theme; state: VariantState };

/** The payload when this page runs inside the frame of the Phone view, or null for the page itself. */
export function framePayload(): FramePayload | null {
  if (!window.name.startsWith(NAME_PREFIX)) return null;
  try {
    return JSON.parse(window.name.slice(NAME_PREFIX.length)) as FramePayload;
  } catch {
    return null;
  }
}

/** In the frame: sends each change of the variant state to the page, so that the page keeps it. */
export function reportFrameState(store: ProtoStore, variant: string) {
  return store.subscribe(() => {
    window.parent.postMessage({ type: MESSAGE, variant, state: store.get(variant) }, "*");
  });
}

/**
 * The source of this page, for the frame. A built prototype is one file whose style and script have the ids
 * proto-css and proto-js. `proto:dev` has no such file, so there the frame loads the page's own address.
 */
function frameSource(): { srcDoc: string } | { src: string } {
  const css = document.getElementById("proto-css")?.textContent;
  const js = document.getElementById("proto-js")?.textContent;
  if (css == null || js == null) return { src: location.href.split("#")[0]! };
  const guard = (code: string) => code.replace(/<\/(script|style)/gi, "<\\/$1");
  return {
    srcDoc: `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${guard(css)}</style><body><div id="root"></div><script type="module">${guard(js)}</script></body></html>`,
  };
}

/**
 * The Phone view: the same prototype in a frame 390px wide. Inside it the viewport is 390px, so the breakpoints and
 * the hover rules of the app apply as on a phone. A change of variant, theme or "Start again" makes a new frame from
 * the state that the page keeps.
 */
export function PhoneFrame({ store, variant, theme, run }: { store: ProtoStore; variant: string; theme: Theme; run: number }) {
  const frame = useRef<HTMLIFrameElement>(null);
  // The state goes in at the start of each frame only; later changes come back from the frame.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `run` makes a new frame after "Start again".
  const name = useMemo(() => NAME_PREFIX + JSON.stringify({ variant, theme, state: store.get(variant) } satisfies FramePayload), [store, variant, theme, run]);
  const source = useMemo(frameSource, []);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow) return;
      const data = event.data as { type?: string; variant?: string; state?: VariantState };
      if (data?.type === MESSAGE && data.variant === variant && data.state) store.replace(variant, data.state);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [store, variant]);

  return (
    <div className="proto-phone">
      <iframe key={name} ref={frame} name={name} title={`Phone view, ${PHONE_WIDTH}px`} width={PHONE_WIDTH} {...source} />
      <p className="proto-phone-label">{PHONE_WIDTH} px</p>
    </div>
  );
}
