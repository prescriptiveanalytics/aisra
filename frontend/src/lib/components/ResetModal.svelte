<script lang="ts">
    import Dialog from "$lib/components/Dialog.svelte";
    import { apiFetch } from "$lib/auth.svelte";
    import { isReloading, reloadPage } from "$lib/reload";

    const {
        isOpen,
        close,
    }: {
        isOpen: boolean;
        close: () => void;
    } = $props();

    let busy = $state(false);
    let error = $state<string | null>(null);

    async function handleReset(): Promise<void> {
        busy = true;
        error = null;

        try {
            const res = await apiFetch("/api/reset", { method: "POST" });
            if (!res.ok) {
                throw new Error();
            }
            // The backend also broadcasts a "reset" event, but this page may not be connected to the event stream.
            reloadPage();
        } catch {
            // The "reset" event may have arrived first and reloaded the page, which cancels this request.
            if (isReloading()) {
                return;
            }
            error = "The application could not be reset.";
            busy = false;
        }
    }
</script>

<Dialog {isOpen} {close} labelledBy="reset-title" class="max-w-md">
    <div class="flex flex-col gap-4 p-6">
        <h2 id="reset-title" class="dialog-title">Reset Application?</h2>
        <p class="m-0 text-sm text-ink-2">
            This stops the agent and the data stream, clears the message history, deletes all
            recorded data and trained models, and restores the default settings. This cannot be
            undone.
        </p>

        {#if error}
            <p class="m-0 text-sm text-alert">{error}</p>
        {/if}

        <div class="flex justify-end gap-2">
            <button type="button" class="btn quiet" disabled={busy} onclick={close}>Cancel</button>
            <button type="button" class="btn warn-solid" disabled={busy} onclick={handleReset}>
                {busy ? "Resetting…" : "Reset"}
            </button>
        </div>
    </div>
</Dialog>
