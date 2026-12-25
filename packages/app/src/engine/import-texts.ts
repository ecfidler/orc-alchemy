// The texts of a character import: why a file did not import, and what the import changed or left out. The engine gives
// codes and data (CharacterImportError and CharacterImportIssue).
import { CONTENT_TYPES } from "./content.ts";
import { type CharacterImportIssue, engine2014 } from "./engine-2014.ts";
import { keyToName } from "./sheet-text.ts";

type CustomProblem = Extract<CharacterImportIssue, { reason: "custom-content" }>["problem"];
type ImportError = InstanceType<ReturnType<typeof engine2014>["CharacterImportError"]>;

/** The line of the import when a character does not build with its custom content. */
export const CUSTOM_BUILD_FAILURE = "The custom options were left out: the app cannot build the character with them.";

/** The problems of an item in words, such as "name is missing, traits 0 name is invalid". */
export const fieldProblems = (problems: readonly { path: readonly (string | number)[]; reason: string }[]) =>
  problems.map(({ path, reason }) => `${path.length > 0 ? path.join(" ") : "the item"} is ${reason === "duplicate" ? "a duplicate" : reason}`).join(", ");

function customProblem({ reason, type, name, fields = [] }: CustomProblem): string {
  if (type === undefined) return "The custom options were left out: they are not a map.";
  const contentType = CONTENT_TYPES.find((known) => known.type === type);
  if (contentType === undefined) return `The custom options of the type ${type} were left out: the app has no such content type.`;
  if (reason === "not-a-map") return `The custom ${contentType.many} were left out: they are not a map.`;
  const why = reason === "not-an-item" ? "it is not an item" : reason === "other-key" ? "its key is not its map key" : fieldProblems(fields);
  return `The custom ${contentType.one} ${name} was left out: ${why}.`;
}

/** What the import changed or left out of a character, as one line. */
export function importIssueText(issue: CharacterImportIssue): string {
  switch (issue.reason) {
    case "custom-content":
      return customProblem(issue.problem);
    case "custom-does-not-build":
      return CUSTOM_BUILD_FAILURE;
    case "converted-item":
      return `The item ${issue.name} is now a custom item, because the SRD 5.1 does not have it.`;
    case "unknown-feature-uses":
      return `The spent uses of ${issue.name} were left out, because the character does not have this feature.`;
    case "homebrew-selection":
      return `Dungeon Master's Vault let this character pick more than the rules allow in ${keyToName(issue.path.at(-1) ?? "")}. The extra picks stay, and the builder counts them as too many.`;
    case "custom-item-fields":
      return `These fields of the custom item ${issue.name || "without a name"} were left out, because the app cannot use them: ${issue.fields.join(", ")}.`;
  }
}

/** Why a character did not import, for the user. */
export function importErrorText(error: unknown): string {
  if (!(error instanceof engine2014().CharacterImportError)) return error instanceof Error ? error.message : String(error);
  const { code, value, path = [] } = error as ImportError;
  switch (code) {
    case "unsupported-version":
      return `Unsupported dmv-character version: ${String(value)}`;
    case "unsupported-rules":
      return `This character uses the ${String(value)} rules, which this app does not support yet`;
    case "unsupported-format":
      return `Unsupported file format: ${String(value)}`;
    case "damaged-character":
      return `This character is damaged${path.length > 0 ? ` at ${path.join(" / ")}` : ""}, so the app cannot import it`;
    case "does-not-build":
      return "The app cannot build this character, so it cannot import it";
    case "not-a-character":
    case "not-json-or-edn":
    case "several-characters":
      return "This is not a character file";
  }
}
