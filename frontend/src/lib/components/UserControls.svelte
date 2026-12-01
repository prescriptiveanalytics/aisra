<script lang="ts">
    import Icon from "$lib/components/Icon.svelte";
    import ThemeMenu from "$lib/components/ThemeMenu.svelte";
    import { authState, logout } from "$lib/auth.svelte";

    const signedIn = $derived(
        authState.status === "authenticated" && authState.user?.authenticationEnabled === true,
    );
</script>

<span class="mx-1.5 h-5 w-px bg-rule" aria-hidden="true"></span>

{#if signedIn}
    <span class="hide-compact mr-1 text-[13px] text-ink-2">
        {authState.user?.email ?? authState.user?.name}
    </span>
{/if}

<ThemeMenu />

{#if signedIn}
    <button type="button" class="icon" onclick={logout} aria-label="Sign out">
        <Icon name="signOut" size={18} />
    </button>
{/if}
