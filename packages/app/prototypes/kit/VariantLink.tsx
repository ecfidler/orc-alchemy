/** What a link to a variant needs. */
export type VariantLinks = {
  /** The variant on the stage, so that its links show as current. */
  current: string;
  /** The label of each variant, by id. */
  labels: Record<string, string>;
  show: (variant: string) => void;
};

/** A link to a variant of the prototype: it shows the variant, or says that the variant shows. */
export function VariantLink({ variant, links: { current, labels, show } }: { variant: string; links: VariantLinks }) {
  const label = labels[variant];
  if (!label) return null;
  return (
    <button type="button" className="proto-variant-link" aria-current={variant === current ? "true" : undefined} onClick={() => show(variant)}>
      {variant === current ? `Showing ${label}` : `Show ${label}`}
    </button>
  );
}
