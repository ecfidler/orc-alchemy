// The record parts of the box "Features & traits" that SheetPlay carries (ORC-473, ORC-474): the closed entries
// (engine/closed.ts) and the organization (engine/organization.ts), each with its write as one sheet change.
import type { Organization } from "./organization.ts";

/** The records of the box "Features & traits" that the sheet page gives it (a part of SheetPlay). */
export interface FeaturesRecord {
  /** The ids of the closed entries (ORC-473). */
  closed?: readonly string[];
  onClosed?: (ids: readonly string[]) => void;
  /** The organization of the tabs (ORC-474). */
  organization?: Organization;
  onOrganization?: (next: Organization) => void;
}
