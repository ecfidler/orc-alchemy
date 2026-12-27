// The feat selection of the Feats step (ORC-435, docs/design/character-builder.md "The Feats step"): each picked feat as
// a block, with About, Customize and Remove, its choices on this step and its choices on other steps. Below the blocks,
// while the character has feats to pick, the list with a detail panel of the Background step (OptionList).

import { unqualify } from "@orc-alchemy/engine/2014/stored";
import { Button, Dialog, type ListPanelPlace } from "@orc-alchemy/ui";
import { type ReactNode, useEffect, useId, useMemo, useRef, useState } from "react";
import { featText, type OptionText } from "../compendium/option-text.ts";
import type { BuilderOption, BuilderSelection } from "../engine/builder.ts";
import { optionsOf } from "../engine/character-2014.ts";
import { FEAT_TYPE } from "../engine/content.ts";
import { optionOrigin } from "../engine/custom.ts";
import { engine2014 } from "../engine/engine-2014.ts";
import type { DetailFact } from "../engine/origin-detail.ts";
import { otherStepLines, stepMark } from "../engine/other-steps.ts";
import { pathKey } from "../engine/picks-over-max.ts";
import { featIncreaseText, featPrereqText, keyToName } from "../engine/sheet-text.ts";
import { useBuilderCharacter, useBuilderContent } from "../state/builder-character.tsx";
import { useHomebrew } from "../state/homebrew.ts";
import { SectionLevelProvider, useStepFrame } from "./builder-context.tsx";
import { type Customizable, type Customize, CustomizeButton, customizableFor, useCustomize } from "./CustomizeDialog.tsx";
import { BlockFrame, BlockSection, BlockTitle, OptionList, OTHER_STEPS_TITLE, OtherSteps } from "./MainPick.tsx";
import { OptionDetailView, useOptionPack } from "./OptionDetail.tsx";
import { TextView } from "./OptionTextPick.tsx";
import { usePick } from "./SelectionControl.tsx";
import { Heading } from "./selection-heading.tsx";

/** True when the selection is a feat selection: the feats of one source, such as the class level or the race that gives them. */
export const isFeatSelection = ({ key, tags }: BuilderSelection) => key === "feats" && tags.includes("feats");

/**
 * The feat selection: its heading with the sources and the left mark, a block for each picked feat, and the list with a
 * detail panel while the character has a feat to pick. A pick adds the block of the feat, and the focus goes to its
 * About button. Remove takes the feat away, with the picks under it, and the focus goes to the heading. `section` draws
 * a selection that a feat opens on this step, as the builder draws a section.
 */
export function FeatPick({ selection, section }: { selection: BuilderSelection; section: (child: BuilderSelection) => ReactNode }) {
  const id = useId();
  const { options } = selection;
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
  // The last Choose or Remove, until its change shows.
  const asked = useRef<{ after: "choose"; key: string } | { after: "remove" } | null>(null);
  const keys = picked.map((option) => option.key).join(" ");
  // biome-ignore lint/correctness/useExhaustiveDependencies: a change of the picked feats is the trigger.
  useEffect(() => {
    const last = asked.current;
    if (last === null) return;
    if (last.after === "remove") heading.current?.focus();
    else if (aboutButtons.current.has(last.key)) aboutButtons.current.get(last.key)?.focus();
    else return;
    asked.current = null;
  }, [keys]);
  const choose = (key: string) => {
    asked.current = { after: "choose", key };
    select(key);
  };
  const remove = (key: string) => {
    asked.current = { after: "remove" };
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
          focusAfterPick={(key) => aboutButtons.current.get(key) ?? null}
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
  // The page ASI or Feat of a new level has the ability point of the feat in this block (ORC-605), so no line names it.
  const lines = useMemo(() => {
    const inBlock = new Set(feat.selections.map(({ actualPath }) => pathKey(actualPath)));
    return otherStepLines(selection, steps, feat.key, (node) => inBlock.has(pathKey(node.actualPath)));
  }, [selection, steps, feat]);
  return (
    <BlockFrame
      header={
        <>
          <BlockTitle name={feat.name} pack={pack} left={stepMark(feat.selections)} level={4} />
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
  text: OptionText | undefined;
}

/**
 * The facts and the text of the feat with the key: from its item in a pack or in the character's custom content (the
 * description, the prerequisite and the ability score increase), or else from the SRD record of the engine (the
 * prerequisite and the text). Null for a feat that no content has.
 */
function useFeatText(key: string): FeatText | null {
  const homebrew = useHomebrew((state) => state.content.homebrew);
  const custom = useBuilderCharacter((state) => state.custom);
  const content = useBuilderContent();
  return useMemo(() => {
    const options = optionsOf(content);
    const origin = optionOrigin(homebrew, custom, FEAT_TYPE, key);
    if (origin.from === "built-in") {
      const record = engine2014().getRecord("feats", key, options);
      if (record === undefined) return null;
      const { prerequisiteText, blocks } = record;
      return { facts: prerequisiteText ? [{ label: "Prerequisite", value: prerequisiteText }] : [], text: blocks && { from: "srd", blocks } };
    }
    const raceName = (race: string) => engine2014().getRecord("races", race, options)?.name ?? keyToName(unqualify(race));
    const prerequisite = featPrereqText(origin.item, raceName);
    const increase = featIncreaseText(origin.item);
    return {
      facts: [
        ...(prerequisite ? [{ label: "Prerequisite", value: prerequisite }] : []),
        ...(increase ? [{ label: "Ability score increase", value: increase }] : []),
      ],
      text: featText({ homebrew, custom }, key),
    };
  }, [homebrew, custom, content, key]);
}

/** The detail of the feat with the key and the name, in the panel, the modal of a narrow part, and About. */
export function FeatDetail({ optionKey, name, pack, place }: { optionKey: string; name: string; pack?: string; place: ListPanelPlace }) {
  const text = useFeatText(optionKey);
  return (
    <OptionDetailView name={name} pack={pack} detail={text && { description: "", facts: text.facts, traits: [] }} place={place}>
      {text?.text && <TextView text={text.text} />}
    </OptionDetailView>
  );
}
