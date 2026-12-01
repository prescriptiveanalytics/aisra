<script lang="ts">
    import Formula from "$lib/components/Formula.svelte";
    import FullFormulaModal from "$lib/components/FullFormulaModal.svelte";
    import { activeMetrics } from "$lib/metrics.svelte";
    import { modelsState } from "$lib/models.svelte";
    import { type ModalComponent, type ModalProps, modals } from "svelte-modals";

    /** The one orchestrated animation: the old formula is wiped, then the new one writes in. */
    const WIPE_MS = 250;
    const SWITCH_MS = 1050;

    const activeId = $derived(modelsState.activeId);
    const residual = $derived(modelsState.activeResidual);
    const base = $derived(modelsState.base);
    const quality = $derived(activeMetrics.latestQuality);

    /** The model the hero formula names, which lags the active model during the switch. */
    let heroId = $state<number | null>(null);
    /** The model the fading ghost of the old formula names. */
    let ghostId = $state<number | null>(null);
    let phase = $state<"idle" | "wipe" | "write">("idle");

    /** Not reactive: remembers the last id the effect acted on, so it does not re-trigger itself. */
    let lastSeenId: number | null | undefined;

    function prefersReducedMotion(): boolean {
        return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    }

    $effect(() => {
        const id = modelsState.activeId;
        if (lastSeenId === id) {
            return;
        }

        const previous = lastSeenId;
        lastSeenId = id;

        // The first value, a model being cleared, and reduced motion all swap without animating.
        if (previous === undefined || previous === null || id === null || prefersReducedMotion()) {
            heroId = id;
            ghostId = null;
            phase = "idle";
            return;
        }

        ghostId = previous;
        phase = "wipe";

        const wipe = setTimeout(() => {
            heroId = id;
            phase = "write";
        }, WIPE_MS);

        const settle = setTimeout(() => {
            phase = "idle";
            ghostId = null;
        }, SWITCH_MS);

        return () => {
            clearTimeout(wipe);
            clearTimeout(settle);
        };
    });

    /**
     * Without a base model there is nothing to write out, so the band shows the shape only. During
     * a switch the rows stay laid out, even while the new residual is still being fetched, so the
     * band keeps its height.
     */
    const expanded = $derived(base !== null && (residual !== null || phase !== "idle"));

    async function openFullFormula(): Promise<void> {
        await modals.open(
            FullFormulaModal as unknown as ModalComponent<ModalProps<unknown>, object, "">,
        );
    }
</script>

<div class="bg-band px-7 pt-5.5 pb-6.5 text-band-ink">
    <div class="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-12 gap-y-3">
        <div class="min-w-0">
            <div class="mb-2 flex items-center gap-2.5 text-[13px] text-band-ink-2">
                <span>Active model</span>
                <span class="num font-semibold text-band-ink">{heroId ?? "none"}</span>
            </div>
            <div class="relative">
                <div
                    class="m hero-eq text-[50px] leading-tight font-normal tracking-tight"
                    class:band-wipe={phase === "wipe"}
                    class:band-write={phase === "write"}
                >
                    <i>&#x177;</i>
                    <span class="text-band-ink-2">=</span>
                    <i>B</i>(<i>x</i>)
                    <span class="text-band-ink-2">+</span>
                    <i>R</i>{#if heroId !== null}<sub class="num">{heroId}</sub>{/if}(<i>x</i>)
                </div>
                {#if phase === "write" && ghostId !== null}
                    <!-- A faint ghost of the formula that was wiped, for a beat. -->
                    <div
                        class="m hero-eq band-ghost pointer-events-none absolute inset-0 text-[50px] leading-tight font-normal tracking-tight"
                        aria-hidden="true"
                    >
                        <i>&#x177;</i>
                        <span>=</span>
                        <i>B</i>(<i>x</i>)
                        <span>+</span>
                        <i>R</i><sub class="num">{ghostId}</sub>(<i>x</i>)
                    </div>
                {/if}
            </div>
        </div>
        <div class="flex flex-col items-end gap-0.5 pb-1.5">
            <span class="text-[13px] text-band-ink-2">Quality</span>
            <span class="num text-[28px] leading-tight font-semibold">
                {quality === null ? "—" : `${quality.toFixed(1)} %`}
            </span>
        </div>
    </div>

    {#if expanded}
        <div
            class="m mt-3.5 grid grid-cols-[auto_minmax(0,1fr)_auto] items-baseline gap-x-2.5 gap-y-1 text-[20px] text-band-ink-3"
            class:invisible={phase === "wipe"}
            class:band-fade-up={phase === "write"}
        >
            <span class="text-right whitespace-nowrap"><i>B</i>(<i>x</i>) =</span>
            <span class="formula-line">
                <Formula expression={base ?? ""} />
            </span>
            <span></span>

            <span class="text-right whitespace-nowrap">
                <i>R</i>{#if activeId !== null}<sub class="num">{activeId}</sub>{/if}(<i>x</i>) =
            </span>
            <span class="formula-line">
                <Formula expression={residual ?? ""} />
            </span>
            <button type="button" class="btn on-band font-sans" onclick={openFullFormula}>
                Full formula
            </button>
        </div>
    {/if}
</div>
