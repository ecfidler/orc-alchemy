// The features of the Summary (ORC-609, docs/design/level-up.md "New features" and "Features that scale").
import { Button } from "@orc-alchemy/ui";
import { type ReactNode, useMemo, useState } from "react";
import type { LevelTexts, OptionText } from "../compendium/option-text.ts";
import { blocksText } from "../compendium/srd-text.ts";
import { TextView } from "../components/OptionTextPick.tsx";
import type { SheetFeature } from "../engine/sheet.ts";
import type { ScaledFeature } from "../engine/sheet-changes.ts";
import type { TextPiece } from "../engine/text-changes.ts";
import { useBuilderCharacter } from "../state/builder-character.tsx";
import { useHomebrew } from "../state/homebrew.ts";
import type { LevelUpFrame } from "./frame.ts";
import { type NewFeature, newFeatures } from "./new-features.ts";
import { SummaryGroup } from "./SummaryGroup.tsx";

/** The new features with their full texts. `sheetFeatures` has the new features of the sheet. */
export function NewFeatures({ frame, sheetFeatures, texts }: { frame: LevelUpFrame; sheetFeatures: SheetFeature[]; texts: LevelTexts }) {
  const homebrew = useHomebrew((state) => state.content.homebrew);
  const custom = useBuilderCharacter((state) => state.custom);
  const features = useMemo(() => newFeatures(sheetFeatures, frame, texts, { homebrew, custom }), [sheetFeatures, frame, texts, homebrew, custom]);
  return (
    <SummaryGroup title="New features" isEmpty={features.length === 0}>
      <div className="space-y-3">
        {features.map((feature, i) => (
          <NewFeatureView key={`${i} ${feature.name}`} feature={feature} />
        ))}
      </div>
    </SummaryGroup>
  );
}

function FeatureView({ name, children }: { name: string; children: ReactNode }) {
  return (
    <article>
      <h4 className="text-[17px] leading-snug font-semibold">{name}</h4>
      {children}
    </article>
  );
}

/** A text with more characters than this is cut. */
const LONG = 460;
/** The cut is at the last space before this character: about four lines. */
const CUT = 380;

const plainText = (text: OptionText) => (text.from === "srd" ? blocksText(text.blocks) : text.text);

/** The start of a long text, or null for a text that is not long. */
function cutText(text: OptionText): string | null {
  const plain = plainText(text);
  if (plain.length <= LONG) return null;
  const space = plain.lastIndexOf(" ", CUT - 1);
  return `${plain.slice(0, space < 0 ? CUT : space).replace(/[.,;:]$/, "")}…`;
}

function NewFeatureView({ feature: { name, text } }: { feature: NewFeature }) {
  const [isOpen, setOpen] = useState(false);
  const cut = text && cutText(text);
  return (
    <FeatureView name={name}>
      {text && (cut && !isOpen ? <p className="text-[16px]">{cut}</p> : <TextView text={text} headingLevel={5} />)}
      {cut && (
        <Button
          variant="link"
          aria-expanded={isOpen}
          aria-label={`${isOpen ? "Show less" : "Show all"} of ${name}`}
          onClick={() => setOpen(!isOpen)}
          className="font-sans text-[13.5px] max-[719px]:min-h-10"
        >
          {isOpen ? "Show less" : "Show all"}
        </Button>
      )}
    </FeatureView>
  );
}

/** The features whose text changes: the new sentence, with each old amount struck out before the new one. */
export function ScaledFeatures({ features }: { features: ScaledFeature[] }) {
  return (
    <SummaryGroup title="Features that scale" isEmpty={features.length === 0}>
      <div className="space-y-3">
        {features.map(({ feature, pieces }) => (
          <FeatureView key={feature.id} name={feature.name}>
            <p className="text-[16px]">
              {pieces.map((piece, i) => (
                <Piece key={i} piece={piece} />
              ))}
            </p>
          </FeatureView>
        ))}
      </div>
    </SummaryGroup>
  );
}

/** A piece of the sentence. A screen reader reads a change as "from 2d6 to 3d6". New words with no old ones are only bold. A screen reader does not read removed words, so it reads the new sentence. */
function Piece({ piece }: { piece: TextPiece }) {
  if (piece.kind === "same") return piece.text;
  const { old, new: now } = piece;
  if (old === null) return <b className="font-bold">{now}</b>;
  const struck = (
    <s aria-hidden={now === null || undefined} className="text-ink-muted decoration-1">
      {old}
    </s>
  );
  if (now === null) return struck;
  return (
    <>
      <span className="sr-only">from </span>
      {struck}
      <span className="sr-only"> to</span> <b className="font-bold">{now}</b>
    </>
  );
}
