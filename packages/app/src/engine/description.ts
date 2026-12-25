// The Description step (ORC-61): the free-form character values, as the old
// builder's Description tab. The name is a value of the entity, and the other
// fields are its details. Text is stored as typed, so "" stays "". XP is an
// int, and a blank XP removes the value. (The import rule R5 differs: there
// a blank XP becomes 0.)
import { type Entity2014, engine2014 } from "./engine-2014.ts";

/** The key of the character name. The Name step holds it, and the Description step has the other fields (ORC-342). */
export const NAME_KEY = "name";

/** The key of a field: the name, or a detail of the character. */
type DescriptionKey = typeof NAME_KEY | Exclude<keyof NonNullable<NonNullable<Entity2014["values"]>["details"]>, "notes">;

export interface DescriptionField {
  key: DescriptionKey;
  label: string;
  /** A one-line field, a text area, or a one-line field with the image at its URL. XP is a one-line field too (normalized). */
  kind: "text" | "textarea" | "url";
  /** The alt text of the image a url field shows. */
  alt?: string;
}

/** The fields in the old builder's order. */
export const DESCRIPTION_FIELDS: DescriptionField[] = [
  { key: NAME_KEY, label: "Character Name", kind: "text" },
  { key: "playerName", label: "Player Name", kind: "text" },
  { key: "xps", label: "Experience Points", kind: "text" },
  { key: "age", label: "Age", kind: "text" },
  { key: "sex", label: "Sex", kind: "text" },
  { key: "height", label: "Height", kind: "text" },
  { key: "weight", label: "Weight", kind: "text" },
  { key: "hair", label: "Hair Color", kind: "text" },
  { key: "eyes", label: "Eye Color", kind: "text" },
  { key: "skin", label: "Skin Color", kind: "text" },
  { key: "personalityTrait1", label: "Personality Trait 1", kind: "textarea" },
  { key: "personalityTrait2", label: "Personality Trait 2", kind: "textarea" },
  { key: "ideals", label: "Ideals", kind: "textarea" },
  { key: "bonds", label: "Bonds", kind: "textarea" },
  { key: "flaws", label: "Flaws", kind: "textarea" },
  { key: "imageUrl", label: "Image URL", kind: "url", alt: "Portrait" },
  { key: "factionName", label: "Faction Name", kind: "text" },
  { key: "factionImageUrl", label: "Faction Image URL", kind: "url", alt: "Faction image" },
  { key: "description", label: "Description/Backstory", kind: "textarea" },
];

/** A value as text: "" when it is not set, and XP as its number. */
export function storedValue({ values }: Entity2014, key: DescriptionKey): string {
  return String((key === NAME_KEY ? values?.name : values?.details?.[key]) ?? "");
}

/** The text as it is stored: as typed, but XP as its int, or "" when blank or not a number. */
export function normalized(key: DescriptionKey, text: string): string {
  if (key !== "xps") return text;
  const n = Number(text);
  return text.trim() === "" || !Number.isFinite(n) ? "" : String(Math.trunc(n));
}

/** Writes a value as typed. For XP, a blank or non-numeric text removes the value, and a number is stored as an int. */
export function setDescription(entity: Entity2014, key: DescriptionKey, text: string): Entity2014 {
  const { setValue } = engine2014();
  if (key === NAME_KEY) return setValue(entity, "name", text);
  const { xps, ...details } = entity.values?.details ?? {};
  if (key !== "xps") return setValue(entity, "details", { ...entity.values?.details, [key]: text });
  const value = normalized(key, text);
  return setValue(entity, "details", value === "" ? details : { ...details, xps: Number(value) });
}
