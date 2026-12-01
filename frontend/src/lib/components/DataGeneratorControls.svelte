<script lang="ts">
    import { type ModalComponent, type ModalProps, modals } from "svelte-modals";
    import DataGeneratorModal from "$lib/components/DataGeneratorModal.svelte";
    import Icon from "$lib/components/Icon.svelte";
    import { generatorState, refreshStatus, restart, start, stop } from "$lib/dataGenerator.svelte";

    const STATUS_POLL_INTERVAL_MS = 2000;

    let busy = $state(false);

    const status = $derived(generatorState.status);
    const running = $derived(status?.status === "running");

    $effect(() => {
        void refreshStatus();
        // The stream also stops on its own once its duration is over.
        const interval = setInterval(() => void refreshStatus(), STATUS_POLL_INTERVAL_MS);
        return () => clearInterval(interval);
    });

    async function run(action: typeof start): Promise<void> {
        busy = true;
        await action();
        busy = false;
    }

    async function openConfiguration(): Promise<void> {
        generatorState.commandError = null;
        await modals.open(
            DataGeneratorModal as unknown as ModalComponent<ModalProps<unknown>, object, "">,
        );
    }
</script>

<div class="flex gap-2">
    {#if running}
        {#if status?.hasPendingConfiguration}
            <button
                type="button"
                class="btn"
                disabled={busy}
                onclick={() => run(restart)}
                title="A new configuration was saved while the stream was running."
            >
                Restart to apply
            </button>
        {/if}
        <button type="button" class="btn" disabled={busy} onclick={() => run(stop)}>
            <Icon name="stop" size={12} />
            Stop
        </button>
    {:else}
        <button
            type="button"
            class="btn"
            disabled={busy || status === null}
            onclick={() => run(start)}
        >
            Start
        </button>
    {/if}

    <button type="button" class="btn" onclick={openConfiguration}>Configure</button>
</div>
