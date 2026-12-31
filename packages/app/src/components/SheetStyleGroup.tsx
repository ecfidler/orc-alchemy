// The group "Sheet style" of the Description step (ORC-651, docs/design/notebook.md "Sheet style in the builder"): the
// tape pattern, the accent color and the sticker icon of the character, and a sample of the sheet that shows each pick.
import {
  ACCENT_COLORS,
  type AccentColor,
  AccentSwatch,
  Photo,
  PictureSelect,
  Sticker,
  TAPE_PATTERNS,
  Tape,
  type TapePattern,
  tapeStyle,
} from "@orc-alchemy/ui";
import { NAME_KEY, storedValue } from "../engine/description.ts";
import type { Entity2014 } from "../engine/engine-2014.ts";
import { characterStyle, defaultStyle, type SheetStyle, STICKER_GROUPS, type StickerIcon, setStyleChoice, styleChoice } from "../engine/sheet-style.ts";
import { UNNAMED } from "./CharacterList.tsx";
import { photoCaption } from "./SheetPhoto.tsx";
import { useMutation } from "./use-mutation.ts";

const PATTERNS = Object.entries(TAPE_PATTERNS) as [TapePattern, string][];
const COLORS = Object.entries(ACCENT_COLORS) as [AccentColor, { name: string }][];

/** The name of the option for no pick of the player. The class of the character then gives the picture. */
const DEFAULT = "Default";

/** A short strip of a tape. */
const Strip = ({ pattern, color }: { pattern: TapePattern; color: AccentColor }) => (
  <span style={tapeStyle(pattern, color)}>
    <Tape flat width={68} />
  </span>
);

/** The three pickers of the group. */
export function SheetStyleFields({ entity }: { entity: Entity2014 }) {
  const run = useMutation();
  const style = characterStyle(entity);
  const choice = styleChoice(entity);
  const byClass = defaultStyle(entity);
  const pick =
    <Part extends keyof SheetStyle>(part: Part) =>
    (value: SheetStyle[Part] | undefined) =>
      void run((entity) => setStyleChoice(entity, part, value));
  return (
    <>
      <PictureSelect<TapePattern>
        label="Tape pattern"
        value={choice.pattern}
        onValueChange={pick("pattern")}
        picture={<Strip pattern={style.pattern} color={style.color} />}
        defaultOption={{ name: DEFAULT, picture: <Strip pattern={byClass.pattern} color={style.color} /> }}
        groups={[{ options: PATTERNS.map(([value, name]) => ({ value, name, picture: <Strip pattern={value} color={style.color} /> })) }]}
        columns={3}
      />
      <PictureSelect<AccentColor>
        label="Accent color"
        value={choice.color}
        onValueChange={pick("color")}
        picture={<AccentSwatch color={style.color} />}
        defaultOption={{ name: DEFAULT, picture: <AccentSwatch color={byClass.color} /> }}
        groups={[{ options: COLORS.map(([value, { name }]) => ({ value, name, picture: <AccentSwatch color={value} /> })) }]}
        columns={7}
      />
      <PictureSelect<StickerIcon>
        label="Sticker icon"
        value={choice.icon}
        onValueChange={pick("icon")}
        picture={<Sticker icon={style.icon} color={style.color} size={24} />}
        defaultOption={{ name: DEFAULT, picture: <Sticker icon={byClass.icon} color={style.color} /> }}
        groups={STICKER_GROUPS.map(({ name, icons }) => ({
          name,
          options: icons.map(([value, name]) => ({ value, name, picture: <Sticker icon={value} color={style.color} /> })),
        }))}
        columns={5}
      />
    </>
  );
}

/**
 * A drawing of a small part of the sheet in the style of the character. It has its tape also while the tape is turned
 * off in Preferences, because it shows what the player picks.
 * A screen reader does not get it: the buttons have the names of the picks.
 */
export function SheetSample({ entity }: { entity: Entity2014 }) {
  const { pattern, color, icon } = characterStyle(entity);
  const name = storedValue(entity, NAME_KEY).trim() || null;
  const image = storedValue(entity, "imageUrl").trim();
  return (
    <div aria-hidden data-sheet-sample style={tapeStyle(pattern, color)} className="flex flex-wrap items-start gap-7 pt-2">
      <div className="w-[400px] max-w-full space-y-[26px]">
        <div className="ui-cut-box relative rounded-[6px_26px_26px_6px] py-3.5 pr-[62px] pl-[18px]">
          <Sticker icon={icon} color={color} turn={7} className="absolute top-2 right-[9px]" />
          <div className="truncate text-[24px] leading-[1.4] font-medium">{name ?? UNNAMED}</div>
        </div>
        <div className="ui-cut-box px-4 pt-[18px] pb-3">
          <Tape />
          <div>
            <span className="ui-highlighter inline-block">+5 Arcana</span>
          </div>
          <div>+2 History</div>
          <div className="ui-tab-row mt-2" data-line="tape">
            <div className="ui-tab-row-list">
              <span className="ui-tab-row-tab" data-open="">
                Features
              </span>
            </div>
          </div>
        </div>
      </div>
      {/* The place of the photo is there before its image loads, so nothing under it moves. */}
      {image && (
        <div className="min-h-[150px] w-32 pt-2">
          <Photo image={image} caption={photoCaption(name)} taped />
        </div>
      )}
    </div>
  );
}
