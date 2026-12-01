<script lang="ts">
    const {
        enabled,
        onChange,
    }: {
        /** Null until the agent settings have loaded, which disables the switch. */
        enabled: boolean | null;
        onChange: (enabled: boolean) => void;
    } = $props();

    const on = $derived(enabled === true);
</script>

<label
    class="group flex cursor-pointer items-center gap-2 text-[13px] text-ink-2 select-none"
    title="Prompt the agent when model quality falls below the threshold"
>
    <input
        type="checkbox"
        role="switch"
        class="sr-only"
        checked={on}
        disabled={enabled === null}
        onchange={(event) => onChange(event.currentTarget.checked)}
    />
    <span
        class="relative inline-block h-4.5 w-8 rounded-full group-has-focus-visible:outline-2 group-has-focus-visible:outline-offset-2 group-has-focus-visible:outline-focus group-has-disabled:opacity-50"
        style:background={on ? "var(--ink)" : "transparent"}
        style:box-shadow="inset 0 0 0 1.5px {on ? 'var(--ink)' : 'var(--border)'}"
    >
        <span
            class="absolute top-0.5 size-3.5 rounded-full transition-[left] duration-150"
            style:left={on ? "16px" : "2px"}
            style:background={on ? "var(--paper)" : "var(--ink-2)"}
        ></span>
    </span>
    Watch quality
</label>
