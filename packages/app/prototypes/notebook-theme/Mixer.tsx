// PROTOTYPE, throwaway: the strip of switches over a page, in the look of the prototype bar and not of the design.
import { useProtoState } from "../kit/index.ts";
import { PEOPLE_BY_KEY } from "./people.ts";
import { CONDITIONS, type Conditions, type Mix, PARTS, type Part, PRESETS, type Ruling, TABS, TAPES, type Tabs } from "./stationery.ts";

export function useMix(preset: string) {
  const [mix, setMix] = useProtoState<Mix>("mix-4", { ...PRESETS[preset], who: "wizard" });
  return { mix, setMix, reset: () => setMix((now) => ({ ...PRESETS[preset], who: now.who })), preset };
}

const tapeOf = (value: string): Pick<Mix, "tape" | "color"> =>
  value === "section" ? { tape: "section", color: undefined } : { tape: "class", color: value === "class" ? undefined : value };

const RULINGS: [Ruling, string][] = [
  ["plain", "Plain"],
  ["dot", "Dots"],
  ["graph", "Graph"],
  ["lined", "Lined"],
];

export function Mixer({ mix, setMix, reset, parts, people = true }: ReturnType<typeof useMix> & { parts?: Part[]; people?: boolean }) {
  const toggle = (part: Part) => setMix((now) => ({ ...now, on: now.on.includes(part) ? now.on.filter((p) => p !== part) : [...now.on, part] }));
  return (
    <div className="mixer" role="group" aria-label="Elements on this page">
      {people && (
        <label className="mixer-group">
          <span>Character</span>
          <select id="mix-who" value={mix.who} onChange={(e) => setMix((now) => ({ ...now, who: e.target.value, color: undefined }))}>
            {Object.entries(PEOPLE_BY_KEY).map(([key, person]) => (
              <option key={key} value={key}>
                {person.label}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="mixer-group">
        <span>Ruling</span>
        <select id="mix-ruling" value={mix.ruling} onChange={(e) => setMix((now) => ({ ...now, ruling: e.target.value as Ruling }))}>
          {RULINGS.map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
      {PARTS.map(({ group, parts: all }) => {
        const shown = all.filter(([id]) => !parts || parts.includes(id));
        return (
          shown.length > 0 && (
            <div key={group} className="mixer-group">
              <span>{group}</span>
              {shown.map(([id, label]) => (
                <button key={id} type="button" aria-pressed={mix.on.includes(id)} onClick={() => toggle(id)}>
                  {label}
                </button>
              ))}
            </div>
          )
        );
      })}
      {people && (
        <label className="mixer-group">
          <span>Tabs</span>
          <select id="mix-tabs" value={mix.tabs} onChange={(e) => setMix((now) => ({ ...now, tabs: e.target.value as Tabs }))}>
            {TABS.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
      )}
      {people && (
        <label className="mixer-group">
          <span>Conditions</span>
          <select
            id="mix-conditions"
            value={mix.conditions ?? "stickers"}
            onChange={(e) => setMix((now) => ({ ...now, conditions: e.target.value as Conditions }))}
          >
            {CONDITIONS.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
      )}
      {people && (
        <label className="mixer-group">
          <span>Tape color</span>
          <select
            id="mix-tape"
            value={mix.tape === "section" ? "section" : (mix.color ?? "class")}
            onChange={(e) => setMix((now) => ({ ...now, ...tapeOf(e.target.value) }))}
          >
            <option value="class">From the class</option>
            <optgroup label="Picked by the player">
              {TAPES.map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </optgroup>
            <option value="section">One for each section</option>
          </select>
        </label>
      )}
      <button type="button" className="mixer-reset" onClick={reset}>
        Back to this look
      </button>
    </div>
  );
}
