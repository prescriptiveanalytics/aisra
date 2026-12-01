<script lang="ts">
    import CopyButton from "$lib/components/CopyButton.svelte";
    import Dialog from "$lib/components/Dialog.svelte";
    import Formula from "$lib/components/Formula.svelte";
    import Icon from "$lib/components/Icon.svelte";
    import { modelsState, type ResidualModel } from "$lib/models.svelte";

    const {
        isOpen,
        close,
        models,
        comparedModelIds,
        onCompare,
    }: {
        isOpen: boolean;
        close: () => void;
        models: ResidualModel[];
        comparedModelIds: number[];
        onCompare: (modelId: number) => void;
    } = $props();

    function compare(modelId: number): void {
        onCompare(modelId);
        close();
    }
</script>

<Dialog {isOpen} {close} labelledBy="compare-model-title" class="max-w-200">
    <div class="flex items-start justify-between gap-4 px-7 pt-6 pb-4.5">
        <div>
            <h2 id="compare-model-title" class="dialog-title">Compare a model</h2>
            <p class="mt-1 mb-0 text-ink-2">
                Its quality chart appears next to the active model. Constants are rounded; copy a
                formula for full precision.
            </p>
        </div>
        <button type="button" class="icon" onclick={close} aria-label="Close">
            <Icon name="close" size={16} />
        </button>
    </div>

    <div class="flex min-h-0 flex-1 flex-col overflow-y-auto px-7 pb-6">
        {#if models.length === 0}
            <p class="m-0 text-ink-2">No models have been trained yet.</p>
        {:else}
            {#each models as model (model.id)}
                {@const isActive = model.id === modelsState.activeId}
                {@const isCompared = comparedModelIds.includes(model.id)}
                <div
                    class="grid grid-cols-[minmax(0,1fr)_auto] gap-x-5 gap-y-2 border-t border-rule py-4.5"
                >
                    <div class="flex items-baseline gap-3">
                        <span class="text-base font-semibold">Model {model.id}</span>
                        {#if isActive}
                            <span class="text-ink-2">active</span>
                        {/if}
                    </div>

                    {#if isActive}
                        <span class="self-center text-ink-2">Always shown</span>
                    {:else if isCompared}
                        <span class="flex items-center gap-1.5 self-center text-ink-2">
                            <Icon name="check" size={14} />
                            Comparing
                        </span>
                    {:else}
                        <div class="flex gap-1">
                            <CopyButton
                                text={model.model}
                                variant="icon"
                                ariaLabel="Copy model {model.id} formula"
                            />
                            <button type="button" class="btn" onclick={() => compare(model.id)}>
                                Compare
                            </button>
                        </div>
                    {/if}

                    <div class="m col-span-full text-lg leading-loose">
                        <i>R</i><sub class="num">{model.id}</sub> =
                        <Formula expression={model.model} fractions="stacked" />
                    </div>
                </div>
            {/each}
        {/if}
    </div>
</Dialog>
