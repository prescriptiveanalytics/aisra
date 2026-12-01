<script lang="ts">
    import "./layout.css";
    import favicon from "$lib/assets/favicon.svg";
    import { themeState, type ThemePreference } from "$lib/theme.svelte";
    import { Modals } from "svelte-modals";
    import { authState, checkAuth } from "$lib/auth.svelte";
    import LoginScreen from "$lib/components/LoginScreen.svelte";
    import ThemeMenu from "$lib/components/ThemeMenu.svelte";

    const { children } = $props();

    $effect(() => {
        void checkAuth();
    });

    $effect(() => {
        const stored = localStorage.getItem("theme");
        if (stored === "light" || stored === "dark" || stored === "system") {
            themeState.preference = stored satisfies ThemePreference;
        }
    });

    $effect(() => {
        const isSystemDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
        themeState.current =
            themeState.preference === "system"
                ? isSystemDark
                    ? "dark"
                    : "light"
                : themeState.preference;

        document.documentElement.dataset.theme = themeState.current;
        localStorage.setItem("theme", themeState.preference);
    });

    $effect(() => {
        const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
        const listener = (e: MediaQueryListEvent): void => {
            if (themeState.preference === "system") {
                themeState.current = e.matches ? "dark" : "light";
            }
        };
        mediaQuery.addEventListener("change", listener);
        return () => mediaQuery.removeEventListener("change", listener);
    });
</script>

<svelte:head><link rel="icon" href={favicon} /></svelte:head>

<Modals>
    {#snippet backdrop({ close })}
        <div
            class="dialog-scrim z-40"
            onclick={() => {
                close();
            }}
            aria-hidden="true"
        ></div>
    {/snippet}
</Modals>

{#if authState.status === "authenticated"}
    <!-- The dashboard shows the user controls in its own top bar. -->
    {@render children()}
{:else}
    <!-- Above the sign-in screen, which covers the viewport and would swallow the clicks. -->
    <div class="absolute top-4 right-4 z-10">
        <ThemeMenu />
    </div>

    {#if authState.status !== "loading"}
        <LoginScreen />
    {/if}
{/if}
