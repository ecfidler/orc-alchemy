// Shared content-pack envelope validation for 2014 and 2024 evaluators.

/**
 * Validates that a user or character-custom pack targets `expectedRules`,
 * has a non-empty `pack.id`, does not collide with reserved built-in pack IDs,
 * and is not duplicated in `seen`.
 */
export function validatePackEnvelope(
  pack: unknown,
  expectedRules: "2014" | "2024",
  reservedIds: readonly string[],
  seen: Set<string>,
  engineSuffix = "",
): void {
  const obj = pack && typeof pack === "object" ? (pack as { rules?: unknown; pack?: { id?: unknown } }) : null;
  if (!obj || obj.rules !== expectedRules) {
    const id = obj?.pack && typeof obj.pack === "object" ? obj.pack.id : undefined;
    const label = typeof id === "string" && id.length > 0 ? `Pack "${id}"` : "Content pack";
    const suffix = engineSuffix ? ` ${engineSuffix}` : "";
    throw new Error(`${label} has unsupported rules edition${suffix}: ${String(obj?.rules)}`);
  }
  const id = obj.pack?.id;
  if (typeof id !== "string" || id.length === 0) {
    throw new Error("Content pack must have a non-empty pack.id");
  }
  if (reservedIds.includes(id)) {
    throw new Error(`Homebrew pack cannot use reserved pack id "${id}"`);
  }
  if (seen.has(id)) {
    throw new Error(`Duplicate content pack id "${id}"`);
  }
  seen.add(id);
}
