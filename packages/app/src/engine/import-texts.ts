// The texts of a character import: why a file did not import, and what the import changed or left out. The engine gives
// codes and data (CharacterImportError and CharacterImportIssue).
import { CONTENT_TYPES } from "@orc-alchemy/engine/2014/stored";
import { type CharacterImportIssue, engine2014 } from "./engine-2014.ts";

type CustomProblem = Extract<CharacterImportIssue, { reason: "custom-content" }>["problem"];
type ImportError = InstanceType<ReturnType<typeof engine2014>["CharacterImportError"]>;

/** The line of the import when a character does not build with its custom content. */
export const CUSTOM_BUILD_FAILURE = "The custom options were left out: the app cannot build the character with them.";

/** The problems of an item in words, such as "name is missing, traits 0 name is invalid". */
export const fieldProblems = (problems: readonly { path: readonly (string | number)[]; reason: string }[]) =>
  problems.map(({ path, reason }) => `${path.length > 0 ? path.join(" ") : "the item"} is ${reason === "duplicate" ? "a duplicate" : reason}`).join(", ");

/** The key of a field in words: "damage type" for "orcpub.dnd.e5/damage-type" and for "damageType". */
const fieldWords = (field: string) =>
  field
    .slice(field.lastIndexOf("/") + 1)
    .replace(/([a-z\d])([A-Z])/g, "$1 $2")
    .replace(/[^\p{L}\d]+/gu, " ")
    .trim()
    .toLowerCase();

function customProblem({ reason, type, name, fields = [] }: CustomProblem): string {
  if (type === undefined) return "The custom options were left out because they could not be imported.";
  const contentType = CONTENT_TYPES.find((known) => known.type === type);
  if (contentType === undefined) return `The custom options of the type ${type} were left out: the app has no such content type.`;
  if (reason === "not-a-map") return `The custom ${contentType.many} were left out because they could not be imported.`;
  const isUnread = reason === "not-an-item" || reason === "other-key";
  return `The custom ${contentType.one} ${name} was left out${isUnread ? " because it could not be imported" : `: ${fieldProblems(fields)}`}.`;
}

/**
 * What the import changed or left out of a character, as one line. Null for an issue that the import does not list: the
 * spent uses of a feature that the character does not have, and the picks over a maximum, which stay on the character.
 */
export function importIssueText(issue: CharacterImportIssue): string | null {
  switch (issue.reason) {
    case "custom-content":
      return customProblem(issue.problem);
    case "custom-does-not-build":
      return CUSTOM_BUILD_FAILURE;
    case "converted-item":
      return `${issue.name} is now a custom item.`;
    case "unknown-feature-uses":
    case "homebrew-selection":
      return null;
    case "custom-item-fields":
      return `Some details of ${issue.name ? `the custom item ${issue.name}` : "a custom item with no name"} were left out: ${issue.fields.map(fieldWords).join(", ")}.`;
  }
}

/** Why a character did not import, for the user. */
export function importErrorText(error: unknown): string {
  if (!(error instanceof engine2014().CharacterImportError)) return error instanceof Error ? error.message : String(error);
  const { code, value } = error as ImportError;
  switch (code) {
    case "unsupported-version":
      return `Unsupported dmv-character version: ${String(value)}`;
    case "unsupported-rules":
      return `This character uses the ${String(value)} rules, which this app does not support yet`;
    case "unsupported-format":
      return `Unsupported file format: ${String(value)}`;
    case "damaged-character":
      return "This character file is damaged, so it can't be imported. Export the character again, then import the new file.";
    case "does-not-build":
      return "There was an error with the character sheet, so it did not import. Export the character again, then import the new file.";
    case "not-a-character":
    case "not-json-or-edn":
    case "several-characters":
      return "This is not a character file";
  }
}
