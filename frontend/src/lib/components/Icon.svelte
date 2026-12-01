<script lang="ts">
    /**
     * The icon set of the dashboard. Each icon inherits `currentColor`, so it takes the colour of
     * the button or text it sits in.
     */
    export type IconName =
        | "moon"
        | "sun"
        | "signOut"
        | "wrench"
        | "bellOff"
        | "stop"
        | "plus"
        | "close"
        | "copy"
        | "check";

    const {
        name,
        size = 16,
        title,
    }: {
        name: IconName;
        size?: number;
        /** Only for a standalone icon that carries meaning; omitted inside a labelled button. */
        title?: string;
    } = $props();

    /** Filled icons are drawn in a 12-unit box, stroked ones in a 24-unit box. */
    const filled = $derived(name === "stop");
    const box = $derived(filled ? 12 : 24);
</script>

<svg
    width={size}
    height={size}
    viewBox="0 0 {box} {box}"
    fill={filled ? "currentColor" : "none"}
    stroke={filled ? "none" : "currentColor"}
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    role={title ? "img" : "presentation"}
    aria-hidden={title ? undefined : "true"}
    aria-label={title}
>
    {#if name === "moon"}
        <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />
    {:else if name === "sun"}
        <circle cx="12" cy="12" r="4" />
        <path
            d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"
        />
    {:else if name === "signOut"}
        <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" />
        <path d="M10 17l-5-5 5-5" />
        <path d="M5 12h11" />
    {:else if name === "wrench"}
        <path
            d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"
        />
    {:else if name === "bellOff"}
        <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        <path d="M18.63 13A17.9 17.9 0 0 1 18 8" />
        <path d="M6.26 6.26A5.8 5.8 0 0 0 6 8c0 7-3 9-3 9h14" />
        <path d="M18 8a6 6 0 0 0-9.33-5" />
        <path d="M2 2l20 20" />
    {:else if name === "stop"}
        <rect x="1" y="1" width="10" height="10" rx="1.5" />
    {:else if name === "plus"}
        <path d="M12 5v14M5 12h14" />
    {:else if name === "close"}
        <path d="M6 6l12 12M18 6l-12 12" />
    {:else if name === "copy"}
        <rect x="8" y="8" width="12" height="12" rx="2" />
        <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
    {:else if name === "check"}
        <path d="M4 12.5l5 5 11-12" />
    {/if}
</svg>
