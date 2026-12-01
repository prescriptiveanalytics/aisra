<script lang="ts">
    import DriftMarkers from "$lib/components/DriftMarkers.svelte";
    import { clock } from "$lib/clock.svelte";
    import { dataStreamState, WINDOW_MS } from "$lib/dataStream.svelte";
    import { activeMetrics } from "$lib/metrics.svelte";
    import { splitVariableName } from "$lib/utils/parseExpression";
    import { formatValue, linePath, PLOT_HEIGHT, PLOT_WIDTH } from "$lib/utils/plot";
    import { penColor } from "$lib/utils/series";

    /** Shown only once importance data has arrived. */
    const { driftTimes }: { driftTimes: number[] } = $props();

    const now = $derived(clock.now);

    /** Importance is a share between 0 and 1, so every lane uses the same scale. */
    const range = $derived({ now, windowMs: WINDOW_MS, min: 0, max: 1 });

    const lanes = $derived(
        activeMetrics.importances.map((series) => {
            const label = splitVariableName(series.feature);
            return {
                feature: series.feature,
                ...label,
                color: penColor(Math.max(dataStreamState.indexOf(series.feature), 0)),
                path: linePath(series.points, range),
                last: series.points.at(-1)?.value ?? null,
            };
        }),
    );
</script>

{#if lanes.length > 0}
    <div class="mt-4.5 flex h-5.5 items-baseline">
        <span class="text-[13px] text-ink-2">Feature importance</span>
    </div>

    {#each lanes as lane (lane.feature)}
        <div
            class="grid h-11 grid-cols-[28px_minmax(0,1fr)_44px] items-center gap-x-2.5 border-t border-rule"
        >
            <span class="m text-right text-lg" style:color={lane.color}>
                <i>{lane.base}</i>{#if lane.subscript}<sub>{lane.subscript}</sub>{/if}
            </span>
            <div class="relative h-full">
                <svg
                    viewBox="0 0 {PLOT_WIDTH} {PLOT_HEIGHT}"
                    preserveAspectRatio="none"
                    class="absolute inset-x-0 inset-y-1.5 h-[calc(100%-12px)] w-full"
                    aria-hidden="true"
                >
                    <DriftMarkers {driftTimes} {now} windowMs={WINDOW_MS} />
                    <path
                        d={lane.path}
                        fill="none"
                        stroke={lane.color}
                        stroke-width="2.25"
                        stroke-linejoin="round"
                        vector-effect="non-scaling-stroke"
                    />
                </svg>
            </div>
            <span class="num text-right text-[13px] font-semibold" style:color={lane.color}>
                {lane.last === null ? "—" : formatValue(lane.last)}
            </span>
        </div>
    {/each}

    <!-- Closes the stack of lanes, which are otherwise only separated by their top rules. -->
    <div class="border-t border-rule"></div>
{/if}
