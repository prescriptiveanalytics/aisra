<script lang="ts">
    import ActiveQualityChart from "$lib/components/ActiveQualityChart.svelte";
    import ComparedModelRow from "$lib/components/ComparedModelRow.svelte";
    import Icon from "$lib/components/Icon.svelte";
    import ImportanceLanes from "$lib/components/ImportanceLanes.svelte";

    const {
        comparedModelIds,
        driftTimes,
        watchQuality,
        onCompareModel,
        onStopComparing,
    }: {
        comparedModelIds: number[];
        driftTimes: number[];
        watchQuality: boolean;
        onCompareModel: () => void;
        onStopComparing: (modelId: number) => void;
    } = $props();
</script>

<div class="flex flex-col gap-4">
    <div class="flex items-center justify-between gap-3">
        <h2 class="m-0 text-base font-semibold">Models</h2>
        <button type="button" class="btn" onclick={onCompareModel}>
            <Icon name="plus" size={14} />
            Compare a model
        </button>
    </div>

    <div class="flex flex-col">
        <ActiveQualityChart {driftTimes} {watchQuality} />

        <ImportanceLanes {driftTimes} />

        {#if comparedModelIds.length > 0}
            <div class="mt-6.5 flex flex-col">
                <div class="h-5.5 text-[13px] text-ink-2">Compared</div>
                {#each comparedModelIds as modelId (modelId)}
                    <ComparedModelRow {modelId} {watchQuality} {onStopComparing} />
                {/each}
            </div>
        {/if}
    </div>
</div>
