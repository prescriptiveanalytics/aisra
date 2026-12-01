<script lang="ts">
    import CopyButton from "$lib/components/CopyButton.svelte";
    import Dialog from "$lib/components/Dialog.svelte";
    import Formula from "$lib/components/Formula.svelte";
    import Icon from "$lib/components/Icon.svelte";
    import { dataStreamState } from "$lib/dataStream.svelte";
    import { modelsState } from "$lib/models.svelte";
    import {
        collectVariables,
        parseExpression,
        splitVariableName,
    } from "$lib/utils/parseExpression";
    import { penClass } from "$lib/utils/series";

    const { isOpen, close }: { isOpen: boolean; close: () => void } = $props();

    let precision = $state<"rounded" | "full">("rounded");

    const activeId = $derived(modelsState.activeId);
    const base = $derived(modelsState.base);
    const residual = $derived(modelsState.activeResidual);

    /** The whole model as one expression, which is what the footer button copies. */
    const whole = $derived(base !== null && residual !== null ? `(${base}) + (${residual})` : null);

    /** The variables the model uses, listed in the footer in their stream colours. */
    const variables = $derived.by(() => {
        const names: string[] = [];
        for (const expression of [base, residual]) {
            const parsed = expression === null ? null : parseExpression(expression);
            for (const name of parsed?.ok ? collectVariables(parsed.node) : []) {
                if (!names.includes(name)) {
                    names.push(name);
                }
            }
        }
        return names.map((name) => ({
            name,
            ...splitVariableName(name),
            penClass: penClass(Math.max(dataStreamState.indexOf(name), 0)),
        }));
    });
</script>

<Dialog {isOpen} {close} labelledBy="full-formula-title" class="max-w-215">
    <!-- The header sits on the band, so the dialog reads as the formula band opened up. -->
    <div class="flex flex-col gap-2.5 bg-band px-7 pt-5.5 pb-6 text-band-ink">
        <div class="flex items-center justify-between gap-4">
            <h2 id="full-formula-title" class="m-0 text-base font-semibold">
                {activeId === null ? "Full formula" : `Model ${activeId}, full formula`}
            </h2>
            <div class="flex items-center gap-2.5">
                <div class="seg on-band" role="group" aria-label="Constants">
                    <button
                        type="button"
                        aria-pressed={precision === "rounded"}
                        onclick={() => (precision = "rounded")}
                    >
                        Rounded
                    </button>
                    <button
                        type="button"
                        aria-pressed={precision === "full"}
                        onclick={() => (precision = "full")}
                    >
                        Full precision
                    </button>
                </div>
                <button type="button" class="icon on-band" onclick={close} aria-label="Close">
                    <Icon name="close" size={16} />
                </button>
            </div>
        </div>
        <div class="m text-[44px] leading-tight">
            <i>&#x177;</i>
            <span class="text-band-ink-2">=</span>
            <i>B</i>(<i>x</i>)
            <span class="text-band-ink-2">+</span>
            <i>R</i>{#if activeId !== null}<sub class="num">{activeId}</sub>{/if}(<i>x</i>)
        </div>
    </div>

    <div class="min-h-0 flex-1 overflow-y-auto px-7 pt-1 pb-2">
        <div
            class="grid grid-cols-[minmax(0,1fr)_auto] gap-x-5 gap-y-1.5 border-b border-rule py-5"
        >
            <div>
                <div class="text-[15px] font-semibold">Base model</div>
                <div class="text-[13px] text-ink-2">
                    Trained once on the first data, never retrained
                </div>
            </div>
            {#if base !== null}
                <CopyButton text={base} label="Copy" ariaLabel="Copy the base model formula" />
            {:else}
                <span></span>
            {/if}
            <div class="m col-span-full mt-2 text-[24px] leading-relaxed">
                {#if base === null}
                    <span class="font-sans text-[15px] text-ink-2">No base model trained yet.</span>
                {:else}
                    <i>B</i>(<i>x</i>) = <Formula
                        expression={base}
                        {precision}
                        fractions="stacked"
                        colored
                    />
                {/if}
            </div>
        </div>

        <div class="grid grid-cols-[minmax(0,1fr)_auto] gap-x-5 gap-y-1.5 py-5">
            <div>
                <div class="text-[15px] font-semibold">
                    {activeId === null ? "Residual model" : `Residual model ${activeId}`}
                </div>
                <div class="text-[13px] text-ink-2">
                    Corrects what the base model misses since the drift. The agent retrains this
                    part.
                </div>
            </div>
            {#if residual !== null}
                <CopyButton
                    text={residual}
                    label="Copy"
                    ariaLabel="Copy the residual model formula"
                />
            {:else}
                <span></span>
            {/if}
            <div class="m col-span-full mt-2 text-[20px] leading-loose">
                {#if residual === null}
                    <span class="font-sans text-[15px] text-ink-2">
                        No residual model trained yet.
                    </span>
                {:else}
                    <i>R</i>{#if activeId !== null}<sub class="num">{activeId}</sub>{/if}(<i>x</i>)
                    =
                    <Formula expression={residual} {precision} fractions="stacked" colored />
                {/if}
            </div>
        </div>
    </div>

    <div
        class="flex flex-wrap items-center justify-between gap-4 border-t border-rule bg-paper px-7 py-3.5"
    >
        {#if variables.length > 0}
            <span class="text-[13px] text-ink-2">
                Variables use their stream colours:
                {#each variables as variable, index (variable.name)}{#if index > 0}{index ===
                        variables.length - 1
                            ? " and "
                            : ", "}{/if}<span class="m {variable.penClass} text-base"
                        ><i>{variable.base}</i>{#if variable.subscript}<sub
                                >{variable.subscript}</sub
                            >{/if}</span
                    >{/each}.
            </span>
        {:else}
            <span></span>
        {/if}
        {#if whole !== null}
            <CopyButton text={whole} label="Copy whole formula" variant="solid" />
        {/if}
    </div>
</Dialog>
