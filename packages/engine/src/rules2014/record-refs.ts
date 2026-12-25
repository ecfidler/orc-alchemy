// The `ref` paths inside a 2014 origin record (ORC-139).

/** Moves each `ref` under `from` to the same place under `to`, in place. The picks of a renamed copy are under its new key. */
export function moveRefs2014(value: unknown, from: readonly string[], to: readonly string[]): void {
  if (typeof value !== "object" || value === null) return;
  for (const [key, child] of Object.entries(value)) {
    if (key === "ref" && Array.isArray(child) && from.every((part, i) => child[i] === part)) {
      (value as Record<string, unknown>)[key] = [...to, ...child.slice(from.length)];
    } else moveRefs2014(child, from, to);
  }
}

/** The path of a record's option in the template, where an own `ref` of the record starts. `raceKey` is the race of a subrace. */
export function optionPath2014(type: "races" | "subraces" | "backgrounds" | "feats", key: string, raceKey = ""): string[] {
  if (type === "subraces") return ["race", raceKey, "subrace", key];
  return [{ races: "race", backgrounds: "background", feats: "feats" }[type], key];
}
