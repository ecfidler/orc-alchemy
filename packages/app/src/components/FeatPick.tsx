// The feat selection of the Feats step (ORC-435, docs/design/character-builder.md "The Feats step"): each picked feat as
// a block, with About, Customize and Remove, its choices on this step and its choices on other steps. Below the blocks,
// while the character has feats to pick, the list with a detail panel of the Background step (OptionList).
import { Button, Dialog, LeftMark, type ListPanelPlace } from "@orc-alchemy/ui";
import { type ReactNode, useEffect, useId, useMemo, useRef, useState } from "react";
import { EntryText } from "../compendium/EntryText.tsx";
import { PlainText, useLoaded } from "../compendium/entry-parts.tsx";
import { loadSrdText } from "../compendium/srd-text.ts";
import { type BuilderOption, type BuilderSelection, templateShape } from "../engine/builder.ts";
import { unqualify } from "../engine/content.ts";
import { optionOrigin } from "../engine/custom.ts";
import type { ContentType } from "../engine/engine.ts";
import { featIncreaseText, featPrereqText } from "../engine/feat-text.ts";
import type { DetailFact } from "../engine/origin-detail.ts";
import { otherStepLines, stepMark } from "../engine/other-steps.ts";
import { shownOptions } from "../engine/selection-control.ts";
import { keyToName } from "../engine/sheet-text.ts";
import { useCharacter, useOpenCharacter } from "../state/character.ts";
import { useHomebrew } from "../state/homebrew.ts";
import { SectionLevelProvider, useStepFrame } from "./builder-context.tsx";
import { type Customizable, type Customize, CustomizeButton, customizableFor, useCustomize } from "./CustomizeDialog.tsx";
import { BlockFrame, BlockSection, OptionList, OTHER_STEPS_TITLE, OtherSteps } from "./MainPick.tsx";
import { OptionDetailView, useOptionPack } from "./OptionDetail.tsx";
import { usePick } from "./SelectionControl.tsx";
import { Comma, Heading } from "./selection-heading.tsx";

/** The content type of the feats. */
const FEAT_TYPE: ContentType = "orcpub.dnd.e5/feats";

/** True when the selection is the feat selection of the character, which the engine has at the top: ["feats"]. */
export const isFeatSelection = ({ actualPath }: BuilderSelection) => actualPath.length === 1 && actualPath[0] === "feats";

/**
 * The feat selection: its heading with the sources and the left mark, a block for each picked feat, and the list with a
 * detail panel while the character has a feat to pick. A pick adds the block of the feat, and the focus goes to its
 * About button. Remove takes the feat away, with the picks under it, and the focus goes to the heading. `section` draws
 * a selection that a feat opens on this step, as the builder draws a section.
 */
export function FeatPick({ selection, section }: { selection: BuilderSelection; section: (child: BuilderSelection) => ReactNode }) {
  const id = useId();
  const options = shownOptions(selection);
  const picked = options.filter((option) => option.selected);
  const packOf = useOptionPack(FEAT_TYPE);
  const chooseButtons = useRef<Record<ListPanelPlace, HTMLButtonElement | null>>({ panel: null, modal: null });
  const { select, deselect, dialog, pending } = usePick(selection);
  // One Customize for the selection, as the Customize line had (ORC-134): after a save, the focus goes to the button of
  // the copy, in the block that takes the place of the block of the original. The feats are always customizable.
  const root = useRef<HTMLElement>(null);
  const customize = useCustomize(selection, customizableFor(selection) as Customizable, root);
  // The list shows while a pick is left. A pick on its way counts, so a fast second click cannot go over the maximum.
  const onTheirWay = [...pending].filter((key) => !selection.selected.includes(key)).length;
  const listShows = selection.max === null || picked.length + onTheirWay < selection.max;

  // After a pick from the list, the focus goes to the About button of the new block: the Choose button that had it is
  // gone, or shows the check. After Remove, the focus goes to the heading. Other changes, such as the copy that Customize
  // makes, leave the focus to their own part.
  const heading = useRef<HTMLDivElement>(null);
  const aboutButtons = useRef(new Map<string, HTMLButtonElement>());
  // The feat of the last Choose, or "" after Remove, until its change shows.
  const asked = useRef<string | null>(null);
  const keys = picked.map((option) => option.key).join(" ");
  // biome-ignore lint/correctness/useExhaustiveDependencies: a change of the picked feats is the trigger.
  useEffect(() => {
    const key = asked.current;
    if (key === null) return;
    if (key === "") heading.current?.focus();
    else if (aboutButtons.current.has(key)) aboutButtons.current.get(key)?.focus();
    else return;
    asked.current = null;
  }, [keys]);
  const choose = (key: string) => {
    asked.current = key;
    select(key);
  };
  const remove = (key: string) => {
    asked.current = "";
    deselect(key);
  };

  return (
    <section ref={root} aria-labelledby={id} className="space-y-3">
      <div ref={heading} tabIndex={-1} className="outline-none">
        <Heading id={id} selection={selection} />
      </div>
      {picked.map((feat) => (
        <FeatBlock
          key={feat.key}
          selection={selection}
          customize={customize}
          feat={feat}
          pack={packOf(feat.key)}
          aboutRef={(button) => {
            if (button) aboutButtons.current.set(feat.key, button);
            else aboutButtons.current.delete(feat.key);
          }}
          onRemove={() => remove(feat.key)}
          busy={pending.has(feat.key)}
        >
          {feat.selections.map(section)}
        </FeatBlock>
      ))}
      {listShows && (
        <OptionList
          selection={selection}
          options={options}
          picked={picked.map((option) => option.key)}
          pickedText="A feat of this character"
          noun="feat"
          packOf={packOf}
          detail={(option, pack, place) => <FeatDetail optionKey={option.key} name={option.name} pack={pack} place={place} />}
          chooseButtons={chooseButtons}
          onChoose={choose}
          pending={pending}
        />
      )}
      {dialog}
      {customize.element}
    </section>
  );
}

interface FeatBlockProps {
  selection: BuilderSelection;
  feat: BuilderOption;
  customize: Customize;
  pack: string | undefined;
  aboutRef: (button: HTMLButtonElement | null) => void;
  onRemove: () => void;
  /** True while the removal of the feat is on its way. */
  busy: boolean;
  /** The sections of the selections that the feat opens on this step. */
  children: ReactNode[];
}

/**
 * The block of a picked feat, with the look of the background block: the header has the name with the pack, the left
 * mark of the feat's own choices, and the ghost buttons About, Customize and Remove. The body has Choices, when the feat
 * has a choice on this step, and the choices on other steps.
 */
function FeatBlock({ selection, feat, customize, pack, aboutRef, onRemove, busy, children }: FeatBlockProps) {
  const [about, setAbout] = useState(false);
  const { steps } = useStepFrame();
  const lines = useMemo(() => otherStepLines(selection, steps, feat.key), [selection, steps, feat.key]);
  return (
    <BlockFrame
      header={
        <>
          <h4 className="flex min-w-0 flex-[1_1_16rem] items-center gap-3">
            <span className="min-w-0 text-[22px] leading-tight font-semibold">
              <span data-pick-name="">{feat.name}</span>
              {pack && <small className="ml-2.5 font-sans text-[12px] font-medium text-ink-muted">{pack}</small>}
              <Comma />
            </span>
            <span className="flex-1" />
            <LeftMark left={stepMark(feat.selections)} />
          </h4>
          <span className="ml-auto inline-flex flex-wrap items-center gap-1.5">
            <Button ref={aboutRef} variant="ghost" size="small" aria-label={`About ${feat.name}`} onClick={() => setAbout(true)}>
              About
            </Button>
            <CustomizeButton customize={customize} option={feat} variant="ghost" size="small" />
            <Button variant="ghost" size="small" aria-label={`Remove ${feat.name}`} aria-busy={busy || undefined} onClick={onRemove}>
              Remove
            </Button>
          </span>
        </>
      }
    >
      {children.length > 0 && (
        <BlockSection title="Choices">
          <SectionLevelProvider level={4}>{children}</SectionLevelProvider>
        </BlockSection>
      )}
      <BlockSection title={OTHER_STEPS_TITLE}>
        <OtherSteps selection={selection} noun="feat" lines={lines} />
      </BlockSection>
      <Dialog open={about} onOpenChange={setAbout} title={feat.name} footer={false}>
        <FeatDetail optionKey={feat.key} name={feat.name} pack={pack} place="modal" />
      </Dialog>
    </BlockFrame>
  );
}

/** The facts and the text of a feat for its detail. */
interface FeatText {
  facts: DetailFact[];
  text: ReactNode;
}

/**
 * The facts and the text of the feat with the key: from its item in a pack or in the character's custom content (the
 * description, the prerequisite and the ability score increase), or else from the SRD text of the Compendium (the
 * prerequisite and the description). Null while the SRD text loads, and for a feat with no text.
 */
function useFeatText(key: string): FeatText | null {
  const homebrew = useHomebrew((state) => state.content.homebrew);
  const custom = useCharacter((state) => state.custom);
  const { content } = useOpenCharacter();
  const origin = optionOrigin(homebrew, custom, FEAT_TYPE, key);
  const builtIn = origin.from === "built-in";
  const { value: srdFeats } = useLoaded(builtIn ? "feats" : undefined, () => loadSrdText("feats"));
  const raceNames = useMemo(
    () =>
      new Map(
        templateShape(content)
          .find((s) => s.key === "race")
          ?.options.map((o) => [o.key, o.name]),
      ),
    [content],
  );
  if (origin.from !== "built-in") {
    const { item } = origin;
    const description = item["~:description"];
    const facts: DetailFact[] = [];
    const prerequisite = featPrereqText(item, (race) => raceNames.get(race) ?? keyToName(unqualify(race)));
    const increase = featIncreaseText(item);
    if (prerequisite) facts.push({ label: "Prerequisite", value: prerequisite });
    if (increase) facts.push({ label: "Ability score", value: increase });
    return { facts, text: typeof description === "string" && description.trim() !== "" ? <PlainText text={description} /> : null };
  }
  const srd = srdFeats?.find((feat) => feat.key === key);
  if (srd === undefined) return null;
  return { facts: [{ label: "Prerequisite", value: srd.prerequisite }], text: <EntryText blocks={srd.description} /> };
}

/** The detail of the feat with the key and the name, in the panel, the modal of a narrow part, and About. */
export function FeatDetail({ optionKey, name, pack, place }: { optionKey: string; name: string; pack?: string; place: ListPanelPlace }) {
  const text = useFeatText(optionKey);
  return (
    <OptionDetailView name={name} pack={pack} detail={text && { description: "", facts: text.facts, traits: [] }} place={place}>
      {text?.text && <div className="text-[16px]">{text.text}</div>}
    </OptionDetailView>
  );
}
