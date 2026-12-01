<script lang="ts">
    import Formula from "$lib/components/Formula.svelte";
    import Icon from "$lib/components/Icon.svelte";
    import { clock } from "$lib/clock.svelte";
    import { QUALITY_THRESHOLD } from "$lib/config";
    import { WINDOW_MS } from "$lib/dataStream.svelte";
    import { connectMetrics, MetricsSeries } from "$lib/metrics.svelte";
    import { modelsState } from "$lib/models.svelte";
    import { lineAt, linePath, PLOT_HEIGHT, PLOT_WIDTH } from "$lib/utils/plot";

    const {
        modelId,
        watchQuality,
        onStopComparing,
    }: {
        modelId: number;
        watchQuality: boolean;
        onStopComparing: (modelId: number) => void;
    } = $props();

    const metrics = new MetricsSeries();

    $effect(() => {
        const source = connectMetrics(metrics, modelId);
        return () => source.close();
    });

    /** The sparkline is 28 px tall and ruled top and bottom, so the plot sits inside those rules. */
    const SPARKLINE_INSET = PLOT_HEIGHT / 28;

    const range = $derived({
        now: clock.now,
        windowMs: WINDOW_MS,
        min: 0,
        max: 100,
        top: SPARKLINE_INSET,
        bottom: PLOT_HEIGHT - SPARKLINE_INSET,
    });

    const expression = $derived(
        modelsState.residuals.find((model) => model.id === modelId)?.model ?? null,
    );
    const quality = $derived(metrics.latestQuality);
    const belowThreshold = $derived(quality !== null && quality < QUALITY_THRESHOLD);
</script>

<div
    class="grid grid-cols-[minmax(0,1fr)_96px_52px_36px] items-center gap-x-3 border-t border-rule py-2.5"
>
    <div class="min-w-0">
        <div class="text-sm font-semibold">Model {modelId}</div>
        <div class="m formula-line text-[15px] text-ink-2">
            <i>R</i><sub class="num">{modelId}</sub> =
            {#if expression === null}
                &#x2014;
            {:else}
                <Formula {expression} />
            {/if}
        </div>
    </div>

    <svg
        viewBox="0 0 {PLOT_WIDTH} {PLOT_HEIGHT}"
        preserveAspectRatio="none"
        class="h-7 w-24"
        role="img"
        aria-label="Quality of model {modelId} over the last two minutes"
    >
        <line
            x1="0"
            x2={PLOT_WIDTH}
            y1={SPARKLINE_INSET}
            y2={SPARKLINE_INSET}
            stroke="var(--rule)"
            vector-effect="non-scaling-stroke"
        />
        <line
            x1="0"
            x2={PLOT_WIDTH}
            y1={PLOT_HEIGHT - SPARKLINE_INSET}
            y2={PLOT_HEIGHT - SPARKLINE_INSET}
            stroke="var(--rule)"
            vector-effect="non-scaling-stroke"
        />
        <line
            x1="0"
            x2={PLOT_WIDTH}
            y1={lineAt(QUALITY_THRESHOLD, range)}
            y2={lineAt(QUALITY_THRESHOLD, range)}
            stroke={watchQuality ? "var(--thr)" : "var(--ink-2)"}
            stroke-opacity={watchQuality ? 1 : 0.45}
            stroke-dasharray={watchQuality ? "2 3" : "0.5 4"}
            stroke-linecap="round"
            vector-effect="non-scaling-stroke"
        />
        <path
            d={linePath(metrics.quality, range)}
            fill="none"
            stroke={belowThreshold ? "var(--alert)" : "var(--ink)"}
            stroke-width="2"
            stroke-linejoin="round"
            vector-effect="non-scaling-stroke"
        />
    </svg>

    <span class="num text-right text-sm font-semibold" class:text-alert={belowThreshold}>
        {quality === null ? "—" : `${Math.round(quality)} %`}
    </span>

    <button
        type="button"
        class="icon"
        onclick={() => onStopComparing(modelId)}
        aria-label="Stop comparing model {modelId}"
    >
        <Icon name="close" size={14} />
    </button>
</div>
