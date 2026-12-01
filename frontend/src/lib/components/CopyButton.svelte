<script lang="ts">
    import Icon from "$lib/components/Icon.svelte";

    /**
     * Copies a formula as the backend wrote it, so a copied constant keeps its full precision even
     * where the dialog shows it rounded.
     */
    const {
        text,
        label,
        ariaLabel,
        variant = "button",
    }: {
        text: string;
        /** Shown next to the icon; omitted for the icon-only variant. */
        label?: string;
        ariaLabel?: string;
        variant?: "button" | "icon" | "solid";
    } = $props();

    let copied = $state(false);
    let resetTimer: ReturnType<typeof setTimeout> | undefined;

    async function copy(): Promise<void> {
        try {
            await navigator.clipboard.writeText(text);
            copied = true;
            clearTimeout(resetTimer);
            resetTimer = setTimeout(() => (copied = false), 1600);
        } catch {
            // The clipboard can be blocked by the browser; the button then simply does nothing.
            copied = false;
        }
    }

    $effect(() => () => clearTimeout(resetTimer));
</script>

<button
    type="button"
    class={variant === "icon" ? "icon" : variant === "solid" ? "btn solid" : "btn quiet"}
    aria-label={ariaLabel}
    onclick={copy}
>
    <Icon name={copied ? "check" : "copy"} size={15} />
    {#if variant !== "icon" && label}
        <span>{copied ? "Copied" : label}</span>
    {/if}
</button>
