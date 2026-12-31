// The color tokens of a style sheet and the contrast math of WCAG, for a unit test that reads the CSS file itself, so
// that the values it checks are the values the app gets.

export type Rgb = [number, number, number];

/** The variables of the first block of `css` with this selector. */
export function cssVariables(css: string, selector: string): Map<string, string> {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`the CSS has no block ${selector}`);
  const body = css.slice(start, css.indexOf("}", start));
  return new Map([...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value.trim()]));
}

/** The variables of the three blocks of a file with colors for each mode: `darkMedia` and `darkAttribute` hold only what changes. */
export const modeVariables = (css: string) => ({
  light: cssVariables(css, ":root"),
  darkMedia: cssVariables(css, ':root:not([data-theme="light"])'),
  darkAttribute: cssVariables(css, ':root[data-theme="dark"]'),
});

export function hexColor(value: string): Rgb {
  const match = /^#([0-9a-f]{6})$/i.exec(value);
  if (!match) throw new Error(`not a hex color: ${value}`);
  const n = parseInt(match[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** `color-mix` in sRGB: the part `p` of `a`, and the rest of `b`. */
export const mixedColor = (a: Rgb, p: number, b: Rgb) => a.map((c, i) => c * p + b[i] * (1 - p)) as Rgb;

/** A color token: a hex value, or `color-mix(in srgb, var(--a) N%, var(--b))`. */
export function tokenColor(tokens: ReadonlyMap<string, string>, name: string): Rgb {
  const value = tokens.get(name);
  if (value === undefined) throw new Error(`no token ${name}`);
  const mix = /^color-mix\(in srgb, var\((--[\w-]+)\) (\d+)%, var\((--[\w-]+)\)\)$/.exec(value);
  if (!mix) return hexColor(value);
  return mixedColor(tokenColor(tokens, mix[1]), Number(mix[2]) / 100, tokenColor(tokens, mix[3]));
}

function luminance([r, g, b]: Rgb): number {
  const [lr, lg, lb] = [r, g, b].map((c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
}

/** The contrast of two colors, from 1 to 21. A text needs 4.5 (WCAG AA). */
export function contrast(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
