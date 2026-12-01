<script lang="ts">
    import { AXIS_FRACTIONS, PLOT_HEIGHT, PLOT_WIDTH } from "$lib/utils/plot";

    /** The vertical grid lines, at the ticks of the shared time axis. */
    const { skipFirst = true }: { skipFirst?: boolean } = $props();

    const fractions = $derived(skipFirst ? AXIS_FRACTIONS.slice(1) : [...AXIS_FRACTIONS]);
</script>

{#each fractions as fraction (fraction)}
    <line
        x1={fraction * PLOT_WIDTH}
        x2={fraction * PLOT_WIDTH}
        y1="0"
        y2={PLOT_HEIGHT}
        stroke="var(--grid)"
        vector-effect="non-scaling-stroke"
    />
{/each}
