<script lang="ts">
    import FormulaNode from "$lib/components/FormulaNode.svelte";
    import { dataStreamState } from "$lib/dataStream.svelte";
    import type { FormulaOptions } from "$lib/types/formula";
    import { collectVariables, parseExpression } from "$lib/utils/parseExpression";
    import { penClass } from "$lib/utils/series";

    const {
        expression,
        precision = "rounded",
        fractions = "inline",
        colored = false,
    }: Omit<FormulaOptions, "penClassOf"> & {
        /** The infix expression as the backend wrote it. */
        expression: string;
        /** Paints each variable in the colour of its stream series. */
        colored?: boolean;
    } = $props();

    const parsed = $derived(parseExpression(expression));

    const variables = $derived(parsed.ok ? collectVariables(parsed.node) : []);

    /**
     * A variable takes the pen of its series in the stream. A variable the stream has not sent
     * falls back to its position in the formula, so a model always reads with distinct colours.
     */
    const penClassOf = $derived((name: string): string | undefined => {
        if (!colored) {
            return undefined;
        }
        const streamIndex = dataStreamState.indexOf(name);
        return penClass(streamIndex >= 0 ? streamIndex : variables.indexOf(name));
    });
</script>

{#if parsed.ok}
    <FormulaNode node={parsed.node} {precision} {fractions} {penClassOf} />
{:else}
    <!-- An expression the parser does not understand is still shown, as the backend wrote it. -->
    <span class="font-sans text-[0.8em] break-all">{expression}</span>
{/if}
