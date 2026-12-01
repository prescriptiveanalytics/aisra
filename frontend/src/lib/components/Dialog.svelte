<script lang="ts">
    import type { Snippet } from "svelte";

    /**
     * The frame every dialog shares: a sheet panel over the scrim, closed with Escape. The backdrop
     * itself is rendered once by the root layout.
     */
    const {
        isOpen,
        close,
        labelledBy,
        class: panelClass = "",
        children,
    }: {
        isOpen: boolean;
        close: () => void;
        /** The id of the element holding the dialog's title. */
        labelledBy: string;
        class?: string;
        children: Snippet;
    } = $props();

    let panel = $state<HTMLDivElement>();

    // Moves focus into the dialog, so Escape reaches it and a screen reader announces it.
    $effect(() => {
        if (isOpen) {
            panel?.focus();
        }
    });
</script>

<svelte:window
    onkeydown={(event: KeyboardEvent) => {
        if (isOpen && event.key === "Escape") {
            event.preventDefault();
            close();
        }
    }}
/>

{#if isOpen}
    <div class="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
        <div
            bind:this={panel}
            role="dialog"
            aria-modal="true"
            aria-labelledby={labelledBy}
            tabindex="-1"
            class="dialog-frame max-h-full w-full overflow-hidden focus:outline-none {panelClass}"
        >
            {@render children()}
        </div>
    </div>
{/if}
