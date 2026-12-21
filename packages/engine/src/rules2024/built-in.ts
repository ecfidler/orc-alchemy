// The built-in content: the pack `srd52`, loaded for the engine one time.
// The test in srd52/srd52.test.ts checks that it loads with no issue.

import pack from "../../content/srd52.json" with { type: "json" };
import type { Template } from "../core/template.ts";
import type { Built2024 } from "./built.ts";
import type { Content } from "./content.ts";
import { getBuiltIn2024, getTemplate2024, hydrateSrd52 } from "./srd52-loader.ts";

export const SRD52 = hydrateSrd52(pack);

/** The content that every character can use. */
export const BUILT_IN: Content = getBuiltIn2024();

/** The template of the built-in content. */
export const template2024: Template<Built2024> = getTemplate2024();
