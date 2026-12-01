<script lang="ts">
    import DriftMarkers from "$lib/components/DriftMarkers.svelte";
    import PlotGrid from "$lib/components/PlotGrid.svelte";
    import { clock } from "$lib/clock.svelte";
    import { QUALITY_THRESHOLD } from "$lib/config";
    import { WINDOW_MS } from "$lib/dataStream.svelte";
    import { activeMetrics } from "$lib/metrics.svelte";
    import { modelsState } from "$lib/models.svelte";
    import {
        belowThresholdPath,
        lineAt,
        linePath,
        PLOT_HEIGHT,
        PLOT_WIDTH,
        xAt,
    } from "$lib/utils/plot";
    import { formatClock } from "$lib/utils/time";

    const {
        driftTimes,
        watchQuality,
    }: {
        driftTimes: number[];
        /** With quality unwatched the threshold goes faint and the region below it is hidden. */
        watchQuality: boolean;
    } = $props();

    const now = $derived(clock.now);
    const activeId = $derived(modelsState.activeId);

    const range = $derived({ now, windowMs: WINDOW_MS, min: 0, max: 100 });

    const path = $derived(linePath(activeMetrics.quality, range));
    const thresholdY = $derived(lineAt(QUALITY_THRESHOLD, range));

    /** The area between the threshold line and the quality curve, wherever quality is below it. */
    const belowThreshold = $derived(
        watchQuality ? belowThresholdPath(activeMetrics.quality, QUALITY_THRESHOLD, range) : null,
    );

    const drifts = $derived(
        driftTimes
            .map((time) => ({ time, x: xAt(time, now, WINDOW_MS) }))
            .filter((drift) => drift.x >= 0 && drift.x <= PLOT_WIDTH),
    );

    const switches = $derived(
        modelsState.switches
            .map((change) => ({ ...change, x: xAt(change.time, now, WINDOW_MS) }))
            .filter((change) => change.x >= 0 && change.x <= PLOT_WIDTH),
    );
</script>

<div class="mb-1 flex h-5.5 items-baseline justify-between gap-3">
    <span class="text-sm">
        {#if activeId === null}
            <span class="text-ink-2">No active model</span>
        {:else}
            <span class="font-semibold">Model {activeId}</span>
            <span class="text-ink-2">active</span>
        {/if}
    </span>
    <span class="text-xs text-ink-2">Quality, %</span>
</div>

<!-- Drift labels end at their line, model labels start at theirs, so the two read apart when close. -->
<div class="grid h-5.5 grid-cols-[28px_minmax(0,1fr)] gap-x-2.5">
    <span></span>
    <div class="relative">
        {#each drifts as drift (drift.time)}
            <span
                class="num absolute -translate-x-full pr-1.25 text-xs font-semibold whitespace-nowrap text-alert"
                style:left="{(drift.x / PLOT_WIDTH) * 100}%"
            >
                Drift {formatClock(drift.time)}
            </span>
        {/each}
        {#each switches as change (change.time)}
            <span
                class="num absolute pl-1.25 text-xs font-semibold whitespace-nowrap text-ink"
                style:left="{(change.x / PLOT_WIDTH) * 100}%"
            >
                Model {change.id} {formatClock(change.time)}
            </span>
        {/each}
    </div>
</div>

<div class="grid h-49 grid-cols-[28px_minmax(0,1fr)] gap-x-2.5 border-y border-rule">
    <div class="num relative text-xs text-ink-2">
        <span class="absolute top-1 right-0">100</span>
        <span
            class="absolute right-0 -translate-y-1/2"
            class:font-semibold={watchQuality}
            class:text-ink={watchQuality}
            style:top="{thresholdY}%"
        >
            {QUALITY_THRESHOLD}
        </span>
        <span class="absolute right-0 bottom-0.5">0</span>
    </div>
    <div class="relative">
        <svg
            viewBox="0 0 {PLOT_WIDTH} {PLOT_HEIGHT}"
            preserveAspectRatio="none"
            class="absolute inset-0 size-full overflow-visible"
            role="img"
            aria-label="Quality of the active model over the last two minutes"
        >
            {#if belowThreshold}
                <path d={belowThreshold} fill="var(--alert)" fill-opacity="0.2" />
            {/if}
            <PlotGrid />
            <line
                x1="0"
                x2={PLOT_WIDTH}
                y1={thresholdY}
                y2={thresholdY}
                stroke={watchQuality ? "var(--thr)" : "var(--ink-2)"}
                stroke-opacity={watchQuality ? 1 : 0.45}
                stroke-width="1.5"
                stroke-dasharray={watchQuality ? "5 4" : "0.5 6"}
                stroke-linecap="round"
                vector-effect="non-scaling-stroke"
            />
            <DriftMarkers {driftTimes} {now} windowMs={WINDOW_MS} />
            {#each switches as change (change.time)}
                <line
                    x1={change.x}
                    x2={change.x}
                    y1="0"
                    y2={PLOT_HEIGHT}
                    stroke="var(--ink)"
                    stroke-width="1.5"
                    vector-effect="non-scaling-stroke"
                />
            {/each}
            <path
                d={path}
                fill="none"
                stroke="var(--ink)"
                stroke-width="2.75"
                stroke-linejoin="round"
                vector-effect="non-scaling-stroke"
            />
        </svg>
    </div>
</div>
