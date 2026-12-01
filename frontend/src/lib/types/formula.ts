/** How a parsed formula is typeset. Shared by `Formula.svelte` and `FormulaNode.svelte`. */
export type FormulaOptions = {
    /** Whether constants are rounded to three significant digits or written out in full. */
    precision?: "rounded" | "full";
    /** Divisions are set inline in the formula band, and stacked in the dialogs. */
    fractions?: "inline" | "stacked";
    /** Gives a variable the colour of its stream series. */
    penClassOf?: (name: string) => string | undefined;
};
