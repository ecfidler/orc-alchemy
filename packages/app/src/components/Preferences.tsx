import { Checkbox, FieldLabel, SectionRule, Select, type SelectOption, type ThemePreference, useThemePreference } from "@orc-alchemy/ui";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { PAGE_TITLE } from "../compendium/entry-parts.tsx";
import { useDots, useSheetTape } from "../state/notebook-preferences.ts";
import { usePreview2024 } from "../state/preview-2024.ts";

const THEMES: SelectOption<ThemePreference>[] = [
  ["light", "Light"],
  ["dark", "Dark"],
  ["system", "Match System"],
];

/** A section of the page: its title on a rule, which also names the section, then its options. */
function Section({ title, className, children }: { title: string; className: string; children: ReactNode }) {
  return (
    <section aria-label={title} className={className}>
      <SectionRule>{title}</SectionRule>
      {children}
    </section>
  );
}

/**
 * The Preferences page at `/preferences` (ORC-149, theme.md "Preferences page"). Each change applies at
 * once; there is no Save button. Later options get their own sections below
 * "Appearance". Preferences stay in this browser and are never exported.
 * "Experimental" holds features that are not finished (ORC-308), and the
 * link to the gallery of the UI package (ORC-417).
 */
export function Preferences() {
  const [theme, setTheme] = useThemePreference();
  const [dots, setDots] = useDots();
  const [tape, setTape] = useSheetTape();
  const [preview, setPreview] = usePreview2024();
  return (
    <>
      <h1 className={PAGE_TITLE}>Preferences</h1>
      <Section title="Appearance" className="mt-6">
        <FieldLabel label="Theme" className="mt-3">
          <Select value={theme} options={THEMES} onValueChange={setTheme} />
        </FieldLabel>
        <div className="mt-4 flex flex-col items-start gap-3">
          <Checkbox checked={dots} onCheckedChange={setDots} label="Show dotted background" />
          <Checkbox checked={tape} onCheckedChange={setTape} label="Show tape accents on the character sheet" />
        </div>
      </Section>
      <Section title="Experimental" className="mt-8">
        <p className="mt-2 text-[15px] text-ink-muted">Features that are not finished. They can change or break.</p>
        <div className="mt-3 flex flex-col items-start gap-3">
          <Checkbox checked={preview} onCheckedChange={setPreview} label="Show the 2024 rules preview page" />
          {preview && (
            <Link to="/dev/2024" className="underline">
              Open the 2024 rules preview
            </Link>
          )}
          <Link to="/dev/ui" className="underline">
            UI gallery
          </Link>
        </div>
      </Section>
    </>
  );
}
