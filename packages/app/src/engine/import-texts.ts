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

/** Why the import left out a part whose form it does not know. */
const formReason = (it: "it" | "them") => `because the file has ${it} in a form that the app cannot read`;

/** The key of a field in words: "damage type" for "orcpub.dnd.e5/damage-type" and for "damageType". */
const fieldWords = (field: string) =>
  field
    .slice(field.lastIndexOf("/") + 1)
    .replace(/([a-z\d])([A-Z])/g, "$1 $2")
    .replace(/[^\p{L}\d]+/gu, " ")
    .trim()
    .toLowerCase();

function customProblem({ reason, type, name, fields = [] }: CustomProblem): string {
  if (type === undefined) return `The custom options were left out, ${formReason("them")}.`;
  const contentType = CONTENT_TYPES.find((known) => known.type === type);
  if (contentType === undefined) return `The custom options of the type ${type} were left out: the app has no such content type.`;
  if (reason === "not-a-map") return `The custom ${contentType.many} were left out, ${formReason("them")}.`;
  const isUnread = reason === "not-an-item" || reason === "other-key";
  return `The custom ${contentType.one} ${name} was left out${isUnread ? `, ${formReason("it")}` : `: ${fieldProblems(fields)}`}.`;
}

/** What the import changed or left out of a character, as one line. */
export function importIssueText(issue: CharacterImportIssue): string {
  switch (issue.reason) {
    case "custom-content":
      return customProblem(issue.problem);
    case "custom-does-not-build":
      return CUSTOM_BUILD_FAILURE;
    case "converted-item":
      return `${issue.name} is now a custom item, because it is not in the SRD 5.1 rules.`;
    case "unknown-feature-uses":
      return `The spent uses of ${issue.name} were left out, because the character does not have this feature.`;
    case "homebrew-selection":
      return `${keyToName(issue.path.at(-1) ?? "")} has more picks than the rules allow. They all stay, and the builder shows how many to remove.`;
    case "custom-item-fields":
      return `Some details of ${issue.name ? `the custom item ${issue.name}` : "a custom item with no name"} were left out, because the app has no place for them: ${issue.fields.map(fieldWords).join(", ")}.`;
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
      return "This character file is damaged, so the app cannot import it. Export the character again, then import the new file.";
    case "does-not-build":
      return "The app cannot work out the sheet of this character, so it did not import it. Export the character again, then import the new file.";
    case "not-a-character":
    case "not-json-or-edn":
    case "several-characters":
      return "This is not a character file";
  }
}
