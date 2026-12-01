<script lang="ts">
    import DataGeneratorControls from "$lib/components/DataGeneratorControls.svelte";
    import DriftMarkers from "$lib/components/DriftMarkers.svelte";
    import PlotGrid from "$lib/components/PlotGrid.svelte";
    import { clock } from "$lib/clock.svelte";
    import { generatorState } from "$lib/dataGenerator.svelte";
    import { dataStreamState, WINDOW_MS } from "$lib/dataStream.svelte";
    import { splitVariableName } from "$lib/utils/parseExpression";
    import {
        axisLabels,
        extentOf,
        formatValue,
        linePath,
        penPosition,
        PLOT_HEIGHT,
        PLOT_WIDTH,
        xAt,
        zeroLine,
    } from "$lib/utils/plot";
    import { penColor } from "$lib/utils/series";
    import { formatClock } from "$lib/utils/time";

    const { driftTimes }: { driftTimes: number[] } = $props();

    const now = $derived(clock.now);
    const running = $derived(generatorState.status?.status === "running");
    const error = $derived(generatorState.commandError ?? generatorState.error);

    /** The lanes share one time axis, and each scales to its own values. */
    const lanes = $derived(
        dataStreamState.series.map((series, index) => {
            const range = {
                now,
                windowMs: WINDOW_MS,
                top: 8,
                bottom: 92,
                ...extentOf(series.points),
            };
            const label = splitVariableName(series.id);

            return {
                id: series.id,
                color: penColor(index),
                base: label.base,
                subscript: label.subscript,
                path: linePath(series.points, range),
                pen: penPosition(series.points, range),
                zero: zeroLine(range),
                last: series.points.at(-1)?.value ?? null,
            };
        }),
    );

    const drifts = $derived(
        driftTimes
            .map((time) => ({ time, x: xAt(time, now, WINDOW_MS) }))
            .filter((drift) => drift.x >= 0 && drift.x <= PLOT_WIDTH),
    );

    const ticks = $derived(axisLabels(now, WINDOW_MS));
</script>

<div class="flex flex-col gap-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-3.5">
            <h2 class="m-0 text-base font-semibold">Data stream</h2>
            <span class="flex items-center gap-2 text-[13px] text-ink-2">
                {#if running}
                    <span class="live"></span>Streaming
                {:else}
                    <span class="size-2 flex-none rounded-full bg-ink-2"></span>Stopped
                {/if}
            </span>
        </div>
        <DataGeneratorControls />
    </div>

    {#if error}
        <p class="m-0 text-sm text-alert">{error}</p>
    {/if}

    {#if lanes.length === 0}
        <p class="m-0 text-sm text-ink-2">
            {running ? "Waiting for the first values." : "No data yet. Start the stream to see it."}
        </p>
    {:else}
        <div class="flex flex-col">
            <!-- The drift times are labelled once, above the first lane. -->
            <div class="lane-grid h-5.5">
                <span></span>
                <div class="relative">
                    {#each drifts as drift (drift.time)}
                        <span
                            class="num absolute -translate-x-1/2 text-xs font-semibold whitespace-nowrap text-alert"
                            style:left="{(drift.x / PLOT_WIDTH) * 100}%"
                        >
                            Drift {formatClock(drift.time)}
                        </span>
                    {/each}
                </div>
                <span></span>
            </div>

            {#each lanes as lane (lane.id)}
                <div class="lane-grid h-28 items-center border-t border-rule">
                    <span class="m text-[21px]" style:color={lane.color}>
                        <i>{lane.base}</i>{#if lane.subscript}<sub>{lane.subscript}</sub>{/if}
                    </span>
                    <div class="relative h-full">
                        <svg
                            viewBox="0 0 {PLOT_WIDTH} {PLOT_HEIGHT}"
                            preserveAspectRatio="none"
                            class="absolute inset-0 size-full overflow-visible"
                            role="img"
                            aria-label="{lane.id} over the last two minutes"
                        >
                            <PlotGrid />
                            {#if lane.zero !== null}
                                <line
                                    x1="0"
                                    x2={PLOT_WIDTH}
                                    y1={lane.zero}
                                    y2={lane.zero}
                                    stroke="var(--zero)"
                                    stroke-dasharray="2 4"
                                    vector-effect="non-scaling-stroke"
                                />
                            {/if}
                            <DriftMarkers {driftTimes} {now} windowMs={WINDOW_MS} />
                            <path
                                d={lane.path}
                                fill="none"
                                stroke={lane.color}
                                stroke-width="2.5"
                                stroke-linejoin="round"
                                stroke-linecap="round"
                                vector-effect="non-scaling-stroke"
                            />
                        </svg>
                        {#if lane.pen}
                            <span
                                class="absolute -right-1 -mt-[4.5px] size-2.25 rounded-full"
                                style:top={lane.pen.top}
                                style:background={lane.color}
                                style:box-shadow="0 0 0 3px var(--paper)"
                            ></span>
                        {/if}
                    </div>
                    <span class="num text-right text-[15px] font-semibold" style:color={lane.color}>
                        {lane.last === null ? "—" : formatValue(lane.last)}
                    </span>
                </div>
            {/each}

            <div class="lane-grid h-7.5 border-t border-border pt-2">
                <span></span>
                <div class="num relative text-xs text-ink-2">
                    {#each ticks as tick (tick.fraction)}
                        <span
                            class="absolute"
                            style:left={tick.fraction === 1 ? "auto" : `${tick.fraction * 100}%`}
                            style:right={tick.fraction === 1 ? "0" : "auto"}
                            style:transform={tick.fraction > 0 && tick.fraction < 1
                                ? "translateX(-50%)"
                                : "none"}
                        >
                            {tick.label}
                        </span>
                    {/each}
                </div>
                <span></span>
            </div>
        </div>
    {/if}
</div>
