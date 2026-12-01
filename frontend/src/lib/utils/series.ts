/**
 * Pens for the stream series, assigned by the position a series has in the stream. The first two
 * are the features, the third is the target, and a fourth and fifth series continue with the
 * remaining feature pens. Beyond that the pens repeat.
 */
const PENS = ["var(--x1)", "var(--x2)", "var(--y)", "var(--x3)", "var(--x4)"] as const;

export const PEN_COUNT = PENS.length;

/** The colour of the series at `index`, for an inline `stroke` or `color`. */
export function penColor(index: number): string {
    return PENS[((index % PEN_COUNT) + PEN_COUNT) % PEN_COUNT];
}

/** The class that paints text in the colour of the series at `index`. */
export function penClass(index: number): string {
    return `pen-${(((index % PEN_COUNT) + PEN_COUNT) % PEN_COUNT) + 1}`;
}
