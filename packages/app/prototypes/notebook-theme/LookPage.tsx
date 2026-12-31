// PROTOTYPE, throwaway: where a player changes the look of a character (the Description step), and where a user turns off
// the dots and the tape (Preferences). The fields around them are drawings of the fields of today.
import { Checkbox, FieldLabel, PixelIcon, SectionRule, Select, SmallPopup, TextInput } from "@orc-alchemy/ui";
import { type CSSProperties, type ReactNode, useState } from "react";
import { StepGroup } from "../../src/components/StepGroup.tsx";
import { useProtoState } from "../kit/index.ts";
import { ARCANA, DOODLES, THINGS } from "./new-icons.ts";
import { IconSticker, NotebookPage, Photo } from "./Page.tsx";
import { PEOPLE_BY_KEY } from "./people.ts";
import { CLASSES, COLOR_NAMES, inkVars, type Mix, PATTERN_NAMES, PRESETS } from "./stationery.ts";

/** What the player picked. A key that is not there follows the class. Pattern and color are keys of CLASSES. */
type Look = { pattern?: string; color?: string; icon?: string };
type Field = keyof Look;

const SHOWN = ["wizard", "barbarian", "druid", "rogue", "pack"];
const CLASS_ICONS = Object.entries(CLASSES).filter(([key]) => key !== "pack");
const ICON_GROUPS: { name: string; icons: { id: string; name: string }[] }[] = [
  { name: "Classes", icons: CLASS_ICONS.map(([, ink]) => ({ id: ink.icon, name: ink.name })) },
  { name: "Major arcana", icons: ARCANA },
  { name: "Miscellaneous", icons: [...THINGS, ...DOODLES] },
];
const ICON_NAMES = new Map(ICON_GROUPS.flatMap((group) => group.icons).map((icon) => [icon.id, icon.name]));
const DEFAULT = "Default";
const LABELS: Record<Field, string> = { pattern: "Tape pattern", color: "Accent color", icon: "Sticker icon" };
const classIconOf = (who: string) => (who === "pack" ? "potion" : CLASSES[who].icon);

const Dot = ({ color }: { color: string }) => <span className="look-dot" style={{ background: CLASSES[color].body, borderColor: CLASSES[color].deep }} />;

export function DescriptionPage({ form }: { form: "popup" | "open" }) {
  const [who, setWho] = useProtoState("who", "wizard");
  const [look, setLook] = useProtoState<Look>("look", {});
  const color = look.color ?? who;
  const pattern = look.pattern ?? who;
  const icon = look.icon ?? classIconOf(who);
  const vars = inkVars(color, pattern);
  const person = PEOPLE_BY_KEY[who];
  const name = person?.name ?? "Tamsin Vey";
  const mix: Mix = { ...PRESETS.markers, on: PRESETS.markers.on.filter((part) => part !== "photo"), who };

  const optionsOf = (field: Field, done = () => {}): ReactNode => {
    const pick = (value: string | undefined) => {
      setLook((now) => ({ ...now, [field]: value }));
      done();
    };
    const option = (value: string | undefined, label: string, picture: ReactNode) => (
      <button
        key={value ?? "class"}
        type="button"
        role="radio"
        aria-checked={look[field] === value}
        aria-label={label}
        title={label}
        className="look-option"
        data-class={value === undefined || undefined}
        onClick={() => pick(value)}
      >
        {picture}
        {value === undefined && <span>{label}</span>}
      </button>
    );
    const row = (label: string, children: ReactNode) => (
      <div className="look-row" role="radiogroup" aria-label={label}>
        {children}
      </div>
    );
    /** The default has a row of its own, so the grid under it stays even (Ethan, 2026-12-31). */
    const withDefault = (picture: ReactNode, rest: ReactNode) => (
      <>
        {row(LABELS[field], option(undefined, DEFAULT, picture))}
        {rest}
      </>
    );
    if (field === "pattern")
      return withDefault(
        <span className="washi" style={inkVars(color, who)} />,
        row(
          "Patterns",
          Object.entries(PATTERN_NAMES).map(([key, text]) => option(key, text, <span className="washi" style={inkVars(color, key)} />)),
        ),
      );
    if (field === "color")
      return withDefault(
        <Dot color={who} />,
        row(
          "Colors",
          Object.entries(COLOR_NAMES).map(([key, text]) => option(key, text, <Dot color={key} />)),
        ),
      );
    return withDefault(
      <IconSticker icon={classIconOf(who)} ink={color} size={48} tilt={0} />,
      ICON_GROUPS.map((group) => (
        <div key={group.name} className="mt-3">
          <span className="ui-label">{group.name}</span>
          {row(
            group.name,
            group.icons.map(({ id, name: text }) => option(id, text, <IconSticker icon={id} ink={color} size={48} tilt={0} />)),
          )}
        </div>
      )),
    );
  };

  const shown: Record<Field, [ReactNode, string]> = {
    pattern: [<span key="p" className="washi" style={vars} />, look.pattern ? PATTERN_NAMES[look.pattern] : DEFAULT],
    color: [<Dot key="c" color={color} />, look.color ? COLOR_NAMES[look.color] : DEFAULT],
    icon: [<IconSticker key="i" icon={icon} ink={color} size={24} tilt={0} />, look.icon ? (ICON_NAMES.get(look.icon) ?? "") : DEFAULT],
  };

  return (
    <>
      <div className="mixer" role="group" aria-label="Sample character">
        <label className="mixer-group">
          <span>Class</span>
          <select id="look-who" value={who} onChange={(e) => setWho(e.target.value)}>
            {SHOWN.map((key) => (
              <option key={key} value={key}>
                {key === "pack" ? "Homebrew class" : CLASSES[key].name}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="mixer-reset" onClick={() => setLook({})}>
          Back to the defaults
        </button>
      </div>
      <NotebookPage mix={mix} current="Characters">
        <h1 className="text-[28px] leading-[1.2] font-[560]">Description</h1>
        <div className="look-page @container/description mt-4 space-y-4">
          <StepGroup name="Appearance" className="space-y-3">
            <div className="grid grid-cols-1 gap-x-[18px] gap-y-3 @min-[600px]/description:grid-cols-3">
              {["Age", "Sex", "Height", "Weight", "Hair Color", "Eye Color", "Skin Color"].map((label) => (
                <FieldLabel key={label} label={label}>
                  <TextInput value="" onValueChange={() => {}} width="full" />
                </FieldLabel>
              ))}
              <div className="col-span-full">
                <FieldLabel label="Image URL">
                  <TextInput value={person?.image ? "https://example.com/portrait.png" : ""} onValueChange={() => {}} width="full" />
                </FieldLabel>
              </div>
            </div>
          </StepGroup>
          <StepGroup name="Sheet style" className="space-y-3">
            {form === "popup" ? (
              <div className="grid grid-cols-1 gap-x-[18px] gap-y-3 @min-[600px]/description:grid-cols-3">
                {(Object.keys(LABELS) as Field[]).map((field) => (
                  <PopupField key={field} label={LABELS[field]} shown={shown[field]} wide={field === "icon"}>
                    {(done) => optionsOf(field, done)}
                  </PopupField>
                ))}
              </div>
            ) : (
              (Object.keys(LABELS) as Field[]).map((field) => (
                <div key={field}>
                  <span className="ui-label">{LABELS[field]}</span>
                  {optionsOf(field)}
                </div>
              ))
            )}
            <Sample name={name} icon={icon} color={color} vars={vars} image={person?.image} />
          </StepGroup>
          <StepGroup name="Personality" className="space-y-3">
            <FieldLabel label="Personality Trait 1">
              <TextInput value="" onValueChange={() => {}} width="full" />
            </FieldLabel>
          </StepGroup>
        </div>
      </NotebookPage>
    </>
  );
}

function PopupField({
  label,
  shown: [picture, text],
  wide,
  children,
}: {
  label: string;
  shown: [ReactNode, string];
  wide: boolean;
  children: (done: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <span className="ui-label">{label}</span>
      <SmallPopup
        open={open}
        onOpenChange={(next) => setOpen(next)}
        title={label}
        trigger={
          <button type="button" className="look-trigger" aria-label={`${label}: ${text}`}>
            {picture}
            <span>{text}</span>
            <PixelIcon name="down" />
          </button>
        }
      >
        {/* The popup is outside of the page, so it takes the tape ends of the page again. */}
        <div className="nb look-popup" data-wide={wide || undefined}>
          {children(() => setOpen(false))}
        </div>
      </SmallPopup>
    </div>
  );
}

/** A small part of the sheet with the look, so that a pick shows at once. */
function Sample({ name, icon, color, vars, image, tape = true }: SampleProps) {
  return (
    <div className="look-sample" style={vars} role="img" aria-label="A sample of the character sheet">
      <div className="nb-sheet">
        <header>
          <div className="look-name border border-rule-strong bg-paper-raised">
            <span>{name}</span>
            <IconSticker icon={icon} ink={color} size={48} tilt={7} />
          </div>
        </header>
        <div className="look-box">
          {tape && <span className="washi" />}
          <p>
            <mark>+5 Arcana</mark>
          </p>
          <p>+2 History</p>
          <p className="look-tab" data-tape={tape || undefined}>
            Features
          </p>
        </div>
      </div>
      {image && <Photo name={name.split(" ")[0]} image={image} ink={color} vars={vars} taped={tape} />}
    </div>
  );
}
type SampleProps = { name: string; icon: string; color: string; vars: CSSProperties; image?: string; tape?: boolean };

export function PreferencesPage() {
  const [dots, setDots] = useProtoState("dots", true);
  const [tape, setTape] = useProtoState("tape", true);
  const mix: Mix = { ...PRESETS.markers, on: ["cut", "stickers"], ruling: dots ? "dot" : "plain", who: "wizard" };
  return (
    <NotebookPage mix={mix} current="Preferences">
      <h1 className="text-[28px] leading-[1.2] font-[560]">Preferences</h1>
      <section aria-label="Appearance" className="mt-6 max-w-[720px]">
        <SectionRule>Appearance</SectionRule>
        <FieldLabel label="Theme" className="mt-3">
          <Select
            value="light"
            options={[
              ["light", "Light"],
              ["dark", "Dark"],
              ["system", "Match System"],
            ]}
            onValueChange={() => {}}
          />
        </FieldLabel>
        <div className="mt-4 flex flex-col items-start gap-3">
          <Checkbox checked={dots} onCheckedChange={setDots} label="Show dotted background" />
          <Checkbox checked={tape} onCheckedChange={setTape} label="Show tape accents on the character sheet" />
        </div>
      </section>
      <section aria-label="Experimental" className="mt-8 max-w-[720px]">
        <SectionRule>Experimental</SectionRule>
        <p className="mt-2 text-[15px] text-ink-muted">Features that are not finished. They can change or break.</p>
      </section>
      <p className="look-aside">Only in this prototype: a part of a sheet, to see the two options.</p>
      <Sample name="Fimble Nackle" icon="book" color="wizard" vars={inkVars("wizard")} image={PEOPLE_BY_KEY.wizard.image} tape={tape} />
    </NotebookPage>
  );
}
