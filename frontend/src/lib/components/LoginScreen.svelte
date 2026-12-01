<script lang="ts">
    import { authState, login } from "$lib/auth.svelte";
    import googleLogo from "$lib/assets/google-logo.svg";

    const authError = new URLSearchParams(window.location.search).get("authError");

    let opening = $state(false);

    const errorMessage = $derived(
        authState.status === "forbidden" || authError === "forbidden"
            ? "Your account is not authorized to use this application."
            : authError === "failed"
              ? "Sign-in failed. Please try again."
              : authState.status === "error"
                ? "The server could not be reached."
                : null,
    );

    function handleSignIn(): void {
        opening = true;
        login();
    }

    /** Three faint traces along the bottom, the shape of the stream the agent fits. */
    const TRACE_WIDTH = 960;
    const traces = [
        { color: "var(--x1)", opacity: 0.4, at: (x: number) => 120 - Math.sin(x / 14) * 34 },
        {
            color: "var(--x2)",
            opacity: 0.4,
            at: (x: number) => 150 - Math.cos(x / 19) * 26 + x * 0.12,
        },
        {
            color: "var(--y)",
            opacity: 0.5,
            at: (x: number) =>
                110 - Math.sin(x / 14) * 40 - Math.cos(x / 19) * 18 - (x > 100 ? 26 : 0),
        },
    ].map((trace) => ({
        ...trace,
        path: Array.from(
            { length: 161 },
            (_, step) =>
                `${step === 0 ? "M" : "L"}${(step * 6).toFixed(1)} ${trace.at(step).toFixed(1)}`,
        ).join(""),
    }));
</script>

<div class="relative flex min-h-dvh flex-col justify-center gap-7 overflow-hidden px-24 py-22">
    <svg
        viewBox="0 0 {TRACE_WIDTH} 200"
        preserveAspectRatio="none"
        class="absolute inset-x-0 bottom-0 h-50 w-full"
        aria-hidden="true"
    >
        {#each traces as trace (trace.color)}
            <path
                d={trace.path}
                fill="none"
                stroke={trace.color}
                stroke-opacity={trace.opacity}
                stroke-width="2"
            />
        {/each}
    </svg>

    <div class="m write relative text-[88px] leading-none tracking-tight">
        <i>&#x177;</i>
        <span class="text-ink-2">=</span>
        <i>B</i>(<i>x</i>)
        <span class="text-ink-2">+</span>
        <i>R</i>(<i>x</i>)
    </div>

    <div class="relative flex max-w-120 flex-col gap-2">
        <h1 class="m m-0 text-4xl font-medium italic">AIsra</h1>
        <p class="m-0 text-base text-ink-2">
            Agent for Interpretable Symbolic Regression and Analysis.
        </p>
        {#if errorMessage}
            <p class="m-0 text-base text-alert">{errorMessage}</p>
        {/if}
    </div>

    <div class="relative flex flex-wrap items-center gap-4">
        {#if opening}
            <span class="flex h-11 items-center text-[15px] text-ink-2">
                Opening Google sign-in
            </span>
        {:else}
            <button type="button" class="gbtn" onclick={handleSignIn}>
                <img src={googleLogo} alt="" class="size-5" />
                Sign in with Google
            </button>
        {/if}
        <span class="text-[13px] text-ink-2">Access is limited to approved accounts.</span>
    </div>
</div>
