// The character that a play-state rule reads: the built character, and the
// edition of its rules. The rules branch on the edition only where SRD 5.1
// and SRD 5.2.1 differ.
// Spec: docs/design/2014-engine.md ("Play-state rules").

import type { Built2014 } from "../rules2014/built.ts";
import type { Built2024 } from "../rules2024/built.ts";

/** A built character with the edition of its rules. */
export type PlayedCharacter = { readonly rules: "2014"; readonly built: Built2014 } | { readonly rules: "2024"; readonly built: Built2024 };
