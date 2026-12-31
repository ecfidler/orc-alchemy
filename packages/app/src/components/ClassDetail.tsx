// The detail of a class (ORC-349, docs/design/character-builder.md "The class cards") and of a subclass (ORC-350,
// "Choices"): the parts of the detail of an option (OptionDetailView), with the class icon and the features table.
// The rules of what it shows are in engine/class-detail.ts.
import { type ListPanelPlace, PixelIcon } from "@orc-alchemy/ui";
import { type ReactNode, useMemo } from "react";
import { PlainText } from "../compendium/entry-parts.tsx";
import type { SubclassText } from "../compendium/option-text.ts";
import { optionsOf } from "../engine/character-2014.ts";
import { CLASS_TYPE, type ClassFeatureRow, classFacts, classFeatures, SUBCLASS_TYPE, subclassDescription, subclassFeatures } from "../engine/class-detail.ts";
import type { ContentType } from "../engine/engine-2014.ts";
import type { OptionDetail } from "../engine/origin-detail.ts";
import { classIcon } from "../engine/sheet-style.ts";
import { useBuilderContent } from "../state/builder-character.tsx";
import { OptionDetailView, useOptionPack, useRecord } from "./OptionDetail.tsx";

/** The help of the record of a pack option or a custom copy of the content type, or undefined for a built-in option. */
function usePackHelp(contentType: ContentType, key: string): string | undefined {
  const record = useRecord(contentType, key);
  return record === undefined ? undefined : String(record.help ?? "");
}

/** What the class with the key gives (classFacts, classFeatures), with the help of the record of a pack class as its description. */
function useClassDetail(key: string): { detail: OptionDetail | null; features: ClassFeatureRow[] } {
  const content = useBuilderContent();
  const help = usePackHelp(CLASS_TYPE, key);
  return useMemo(() => {
    const options = optionsOf(content);
    return { detail: classFacts(key, options, help), features: classFeatures(key, options) };
  }, [content, key, help]);
}

/** The features table of a class or a subclass: the column headings "Level" and "Features", and a row for each level. */
function FeaturesTable({ rows }: { rows: ClassFeatureRow[] }) {
  return (
    <table className="w-full border-collapse text-left">
      <thead>
        <tr className="font-sans text-[12.5px] font-bold">
          <th scope="col" className="w-14 pb-1 font-bold">
            Level
          </th>
          <th scope="col" className="pb-1 font-bold">
            Features
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ level, names }) => (
          <tr key={level} className="border-t border-rule align-top">
            <td className="pt-1 font-sans text-[12px] text-ink-muted">{level}</td>
            <td className="py-0.5 text-[15px]">{names.join(", ")}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/**
 * The detail of a class, as its modal shows it (ORC-349): the icon at 32px with the description, the facts, and the
 * features table with the column headings "Level" and "Features".
 */
export function ClassDetail({ optionKey, name, pack }: { optionKey: string; name: string; pack?: string }) {
  const { detail, features } = useClassDetail(optionKey);
  const icon = classIcon(optionKey);
  return (
    <OptionDetailView name={name} pack={pack} detail={detail} place="modal" icon={icon && <PixelIcon name={icon} className="me-0 size-8" />}>
      {features.length > 0 && <FeaturesTable rows={features} />}
    </OptionDetailView>
  );
}

/** The features table of a subclass from its record (subclassFeatures). */
function RecordTable({ classKey, optionKey }: { classKey: string; optionKey: string }) {
  const content = useBuilderContent();
  const features = useMemo(() => subclassFeatures(classKey, optionKey, optionsOf(content)), [classKey, optionKey, content]);
  return features.length > 0 ? <FeaturesTable rows={features} /> : null;
}

/**
 * The detail of a subclass (ORC-350): its name as a heading in the panel, the pack, the description, and the features
 * table. Without `text`, as in the subclass dialog, the description is the help of the record of a pack subclass, or
 * else the SRD sentence, and the table is from its record. With `text` (subclassText), the text gives the description and
 * its own table, when it has one, and `children` shows below the table, for the text of each feature.
 */
export function SubclassDetail({
  classKey,
  optionKey,
  name,
  place,
  text,
  children,
}: {
  classKey: string;
  optionKey: string;
  name: string;
  place: ListPanelPlace;
  text?: SubclassText;
  children?: ReactNode;
}) {
  const help = usePackHelp(SUBCLASS_TYPE, optionKey);
  const pack = useOptionPack(SUBCLASS_TYPE)(optionKey);
  // A text of a pack can have more than one paragraph.
  const description = text === undefined ? subclassDescription(optionKey, help) : "";
  return (
    <OptionDetailView name={name} pack={pack} detail={{ description, facts: [], traits: [] }} place={place}>
      {text && text.description !== "" && (
        <div className="text-[16px]">
          <PlainText text={text.description} />
        </div>
      )}
      {text?.rows ? <FeaturesTable rows={text.rows} /> : <RecordTable classKey={classKey} optionKey={optionKey} />}
      {children}
    </OptionDetailView>
  );
}
