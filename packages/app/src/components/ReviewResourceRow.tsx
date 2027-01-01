// The rows of the Review uses page for a resource and its options (ORC-480; docs/design/homebrew-forms.md, "Review
// uses page"), as in row 6 of the ORC-460 prototype. A resource row says what the resource is in one sentence, and
// "Change" opens the fields of the resource card below it. A row whose resource replaces a stored plain use shows that
// use with a line through it. An option row has the Cost control, and a selection row the cost block of the picks;
// both are disabled until the row of their new resource is checked. A row of Wild Shape limits says what Save adds, and has
// no fields. The rows come from review-resource-rows.ts.

import { Button, Checkbox } from "@orc-alchemy/ui";
import { memo, type ReactNode, useState } from "react";
import type { StoredMap } from "../engine/engine-2014.ts";
import { CostControl } from "./builders/CostControl.tsx";
import { withFeatureCost } from "./builders/cost-form.ts";
import { Card, Help } from "./builders/fields.tsx";
import { ResourceCard } from "./builders/ResourceCard.tsx";
import { optionsText, resourceParts } from "./builders/resource-suggestion-form.ts";
import type { ResourceDraft, ResourcePageRow, ResourceRow } from "./builders/review-resource-rows.ts";
import { storedUsesText } from "./builders/review-resource-rows.ts";
import type { PageDraft } from "./builders/review-uses.ts";
import { SelectionCost } from "./builders/SelectionCosts.tsx";
import type { Span, TextMatch } from "./builders/suggestion-text.ts";
import { WILD_SHAPE_LIMITS } from "./builders/WildShapeSection.tsx";
import { wildShapeText } from "./builders/wild-shape-form.ts";

/** The tag of a row, in Inter caps: "Option", "Skipped", "No suggestion". Each row of the Review uses page has this one form. */
export const ROW_TAG = "font-sans text-xs uppercase tracking-wide text-ink-muted";

const TAGS: Record<ResourcePageRow["kind"], string> = { resource: "Resource", option: "Option", selection: "Options", "wild-shape": WILD_SHAPE_LIMITS };

/**
 * One row of a resource, an option, a selection or Wild Shape limits: its checkbox, its tag, the text that the rules matched, and its
 * fields. needs says which row of a new resource the option waits for, while that row stores nothing; the row is then
 * disabled.
 */
export const ReviewResourceRow = memo(function ReviewResourceRow({
  row,
  draft,
  skipped,
  needs,
  onChange,
}: {
  row: ResourcePageRow;
  draft: ResourceDraft;
  skipped: boolean;
  needs: string | undefined;
  onChange: (id: string, next: (draft: PageDraft) => PageDraft) => void;
}) {
  const blocked = needs !== undefined;
  // A blocked row is muted: its name in --ink-muted, as a locked row of a list (docs/design/theme.md), and its text and
  // its controls dimmed, because a disabled control keeps most of its own colors.
  const body = blocked ? "grid gap-2 opacity-60" : "contents";
  const set = (next: (d: ResourceDraft) => ResourceDraft) => onChange(row.id, (d) => (d.kind === "uses" ? d : next(d)));
  const tag = row.kind === "resource" && row.line.resource.replacesUses ? "Resource in place of a use count" : TAGS[row.kind];
  return (
    <Card
      top={
        <>
          <Checkbox
            label={<span className={blocked ? "font-bold text-ink-muted" : "font-bold"}>{row.featureName}</span>}
            name={row.name}
            checked={draft.checked && !blocked}
            disabled={blocked}
            onCheckedChange={(checked) => set((d) => ({ ...d, checked }))}
          />
          <span className={ROW_TAG}>{tag}</span>
          {skipped && <span className={ROW_TAG}>Skipped</span>}
        </>
      }
    >
      {row.kind === "resource" && draft.kind === "resource" && (
        <ResourceFields row={row} resource={draft.resource} onChange={(resource) => set((d) => ({ ...d, kind: "resource", resource }))} />
      )}
      {row.kind === "option" && draft.kind === "option" && (
        <div className={body}>
          {row.option.match ? (
            <Quotes text={String(row.feature["~:description"] ?? "")} matches={[row.option.match]} />
          ) : (
            <p className="text-[14.5px]">The name is “{row.option.name}”.</p>
          )}
          <CostControl
            name={row.name}
            trait={withFeatureCost(row.feature, draft.cost)}
            resources={row.resources}
            onChange={(cost) => set(() => ({ checked: cost.kind !== "none", kind: "option", cost }))}
            disabled={blocked}
          />
        </div>
      )}
      {row.kind === "selection" && draft.kind === "selection" && (
        <div className={body}>
          <p className="text-[14.5px]">
            Each of the {row.selection.picks.length} options says “{phraseOf(row.selection.picks[0].match)}”.
          </p>
          <SelectionCost
            name={row.name}
            options={row.options}
            value={draft.cost}
            resources={row.resources}
            onChange={(cost) => set(() => ({ checked: cost !== undefined, kind: "selection", cost }))}
            disabled={blocked}
          />
        </div>
      )}
      {row.kind === "wild-shape" && (
        <>
          <Quotes text={String(row.feature["~:description"] ?? "")} matches={row.suggestion.matches} />
          <p>{wildShapeText(row.suggestion)}.</p>
        </>
      )}
      {needs !== undefined && <Help>{needs}</Help>}
    </Card>
  );
});

/** The phrase of a match: the words that the rules read, such as "spend 1 steam point". */
const phraseOf = (match: TextMatch) => match.quote.slice(match.phrase.start - match.sentence.start, match.phrase.end - match.sentence.start);

/** The fields of a resource row: the sentence of the pool, the stored use that the resource replaces, the summary, and Change. */
function ResourceFields({ row, resource, onChange }: { row: ResourceRow; resource: StoredMap; onChange: (resource: StoredMap) => void }) {
  const [open, setOpen] = useState(false);
  const { line } = row;
  const parts = resourceParts(resource, row.source, row.className);
  const options = line.count === 0 ? "" : ` It has ${optionsText(line.count)}.`;
  return (
    <>
      <Quotes text={line.resource.text} matches={[line.resource.match]} />
      {line.resource.replacesUses && (
        <p className="text-[14.5px]">
          Stored now: <s>{storedUsesText(row.feature)}</s>. Save puts the resource in its place.
        </p>
      )}
      <p className="flex flex-wrap items-baseline gap-x-3">
        <span>
          {["A resource", parts.join(", ")].filter(Boolean).join(": ")}.{options}
        </span>
        <Button variant="link" aria-expanded={open} aria-label={`${row.name}: ${open ? "Hide the fields" : "Change"}`} onClick={() => setOpen(!open)}>
          {open ? "Hide the fields" : "Change"}
        </Button>
      </p>
      {open && (
        <ResourceCard
          resource={resource}
          n={1}
          label={`${row.name} resource`}
          levelName={row.className}
          classKey={row.source.classKey}
          subclass={row.source.subclass}
          onChange={onChange}
          onName={(name) => onChange({ ...resource, "~:name": name })}
          options={line.count}
        />
      )}
    </>
  );
}

/** The sentences of the matches, each once, with the phrases in it marked. */
export function Quotes({ text, matches }: { text: string; matches: TextMatch[] }) {
  const sentences: { sentence: Span; phrases: Span[] }[] = [];
  for (const { sentence, phrase } of [...matches].sort((a, b) => a.sentence.start - b.sentence.start)) {
    const same = sentences.find((s) => s.sentence.start === sentence.start && s.sentence.end === sentence.end);
    if (same) same.phrases.push(phrase);
    else sentences.push({ sentence, phrases: [phrase] });
  }
  return (
    <>
      {sentences.map(({ sentence, phrases }) => {
        const parts: ReactNode[] = [];
        let at = sentence.start;
        for (const phrase of [...phrases].sort((a, b) => a.start - b.start)) {
          if (phrase.start < at) continue; // a phrase inside one already marked
          parts.push(text.slice(at, phrase.start));
          parts.push(
            <mark key={phrase.start} className="bg-note px-[2px] text-note-ink">
              {text.slice(phrase.start, phrase.end)}
            </mark>,
          );
          at = phrase.end;
        }
        parts.push(text.slice(at, sentence.end));
        return (
          <blockquote key={sentence.start} className="border-l-4 border-rule-strong pl-2 text-[14.5px]">
            {"“"}
            {parts}
            {"”"}
          </blockquote>
        );
      })}
    </>
  );
}
