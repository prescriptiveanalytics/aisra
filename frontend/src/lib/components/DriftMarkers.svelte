<script lang="ts">
    import { PLOT_HEIGHT, PLOT_WIDTH, xAt } from "$lib/utils/plot";

    /**
     * The dashed line that marks each quality drop. The same marker is drawn in every stream lane,
     * in the quality chart and in the importance lanes, so a drift lines up across all of them.
     */
    const {
        driftTimes,
        now,
        windowMs,
    }: {
        driftTimes: number[];
        now: number;
        windowMs: number;
    } = $props();

    const positions = $derived(
        driftTimes.map((time) => xAt(time, now, windowMs)).filter((x) => x >= 0 && x <= PLOT_WIDTH),
    );
</script>

{#each positions as x (x)}
    <line
        x1={x}
        x2={x}
        y1="0"
        y2={PLOT_HEIGHT}
        stroke="var(--alert)"
        stroke-width="1.5"
        stroke-dasharray="4 3"
        vector-effect="non-scaling-stroke"
    />
{/each}
