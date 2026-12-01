<script lang="ts">
    import Icon from "$lib/components/Icon.svelte";
    import { THEME_PREFERENCES, themeState, type ThemePreference } from "$lib/theme.svelte";

    /** Set on the formula band, where the control sits on `--band` instead of `--paper`. */
    const { onBand = false }: { onBand?: boolean } = $props();

    let open = $state(false);
    let wrapper = $state<HTMLDivElement>();
    let trigger = $state<HTMLButtonElement>();
    const items = $state<(HTMLButtonElement | undefined)[]>([]);

    const currentLabel = $derived(
        THEME_PREFERENCES.find((p) => p.value === themeState.preference)?.label ?? "Light",
    );

    function close(returnFocus: boolean): void {
        open = false;
        if (returnFocus) {
            trigger?.focus();
        }
    }

    function select(preference: ThemePreference): void {
        themeState.preference = preference;
        close(true);
    }

    function openAndFocus(index: number): void {
        open = true;
        // The menu is rendered only while open, so focusing waits for the DOM update.
        requestAnimationFrame(() => items[index]?.focus());
    }

    function handleTriggerKeydown(event: KeyboardEvent): void {
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            openAndFocus(event.key === "ArrowDown" ? 0 : THEME_PREFERENCES.length - 1);
        }
    }

    function handleMenuKeydown(event: KeyboardEvent, index: number): void {
        if (event.key === "Escape") {
            event.preventDefault();
            close(true);
        } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            const step = event.key === "ArrowDown" ? 1 : -1;
            const count = THEME_PREFERENCES.length;
            items[(index + step + count) % count]?.focus();
        } else if (event.key === "Home") {
            event.preventDefault();
            items[0]?.focus();
        } else if (event.key === "End") {
            event.preventDefault();
            items[THEME_PREFERENCES.length - 1]?.focus();
        }
    }

    /** Closes the menu when focus or a click leaves it, so it never stays open behind the page. */
    function handleFocusOut(event: FocusEvent): void {
        const next = event.relatedTarget;
        if (!(next instanceof Node) || !wrapper?.contains(next)) {
            open = false;
        }
    }
</script>

<svelte:window
    onpointerdown={(event: PointerEvent) => {
        if (open && event.target instanceof Node && !wrapper?.contains(event.target)) {
            open = false;
        }
    }}
/>

<div bind:this={wrapper} class="relative" onfocusout={handleFocusOut}>
    <button
        bind:this={trigger}
        type="button"
        class="icon"
        class:on-band={onBand}
        aria-label="Theme: {currentLabel}"
        aria-haspopup="menu"
        aria-expanded={open}
        onclick={() => (open ? close(false) : openAndFocus(0))}
        onkeydown={handleTriggerKeydown}
    >
        <Icon name={themeState.current === "light" ? "moon" : "sun"} size={18} />
    </button>

    {#if open}
        <div
            role="menu"
            aria-label="Theme"
            class="dialog-frame absolute top-full right-0 z-50 mt-1 min-w-40 gap-0.5 p-1.5"
        >
            {#each THEME_PREFERENCES as preference, index (preference.value)}
                <button
                    bind:this={items[index]}
                    type="button"
                    role="menuitemradio"
                    aria-checked={themeState.preference === preference.value}
                    class="flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-sm text-ink-2 hover:bg-wash hover:text-ink aria-checked:font-semibold aria-checked:text-ink"
                    onclick={() => select(preference.value)}
                    onkeydown={(event) => handleMenuKeydown(event, index)}
                >
                    <span class="w-3.5">
                        {#if themeState.preference === preference.value}
                            <Icon name="check" size={14} />
                        {/if}
                    </span>
                    {preference.label}
                </button>
            {/each}
        </div>
    {/if}
</div>
