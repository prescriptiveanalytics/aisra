<script lang="ts">
    import SvelteMarkdown, {
        type RendererComponent,
        type Renderers,
    } from "@humanspeak/svelte-markdown";
    import { KatexRenderer, markedKatex } from "@humanspeak/svelte-markdown/extensions";
    import { tick } from "svelte";
    import Icon from "$lib/components/Icon.svelte";
    import WatchQualitySwitch from "$lib/components/WatchQualitySwitch.svelte";
    import { QUALITY_THRESHOLD } from "$lib/config";
    import type { ServerEvent } from "$lib/types/serverEvents";
    import { groupLogEntries } from "$lib/utils/agentLog";
    import { formatClock } from "$lib/utils/time";

    const {
        serverEvents,
        isDone,
        isStopping,
        watchQuality,
        onWatchQualityChange,
        onSendMessage,
        onStop,
    }: {
        /** Newest first; the log is rendered bottom-up so it stays anchored to the newest entry. */
        serverEvents: ServerEvent[];
        isDone: boolean;
        isStopping: boolean;
        watchQuality: boolean | null;
        onWatchQualityChange: (enabled: boolean) => void;
        onSendMessage: (message: string) => void;
        onStop: () => void;
    } = $props();

    let message = $state("");

    /** The agent writes `$…$` inline and `$$…$$` for display maths. */
    const extensions = [markedKatex({ singleDollarInline: true })];
    // The renderer map is typed with the extension's own token keys, which `Renderers` omits.
    const renderers: Partial<Renderers> & Record<"inlineKatex" | "blockKatex", RendererComponent> =
        {
            inlineKatex: KatexRenderer,
            blockKatex: KatexRenderer,
        };

    const entries = $derived(groupLogEntries(serverEvents));

    /** The newest fragment carries the caret while the agent is still writing. */
    const streamingFragmentId = $derived(
        !isDone && serverEvents[0]?.type === "fragment" ? serverEvents[0].id : null,
    );

    function handleSubmit(submitEvent: Event): void {
        submitEvent.preventDefault();
        send();
    }

    function send(): void {
        if (!message.trim() || !isDone) {
            return;
        }
        onSendMessage(message.trim());
        message = "";
    }

    let box = $state<HTMLTextAreaElement>();

    /**
     * Enter sends. Shift+Enter inserts a newline on its own, but Ctrl+Enter does not, so the
     * newline is inserted at the caret here. A key press that completes an IME composition is
     * left alone, because it is finishing a word rather than ending the message.
     */
    function handleKeydown(event: KeyboardEvent): void {
        if (event.key !== "Enter" || event.isComposing || event.shiftKey) {
            return;
        }

        event.preventDefault();

        if (!(event.ctrlKey || event.metaKey)) {
            send();
        } else if (box) {
            insertNewline(box);
        }
    }

    function insertNewline(textarea: HTMLTextAreaElement): void {
        const { selectionStart, selectionEnd } = textarea;
        message = `${message.slice(0, selectionStart)}\n${message.slice(selectionEnd)}`;

        // The caret is restored once the new value has reached the textarea.
        void tick().then(() => textarea.setSelectionRange(selectionStart + 1, selectionStart + 1));
    }

    /** Grows the one-row box with the message, so a newline does not scroll the text out of view. */
    $effect(() => {
        const isEmpty = message === "";

        if (!box) {
            return;
        }

        // An empty box keeps its one row: Chrome counts a wrapped placeholder in `scrollHeight`.
        box.style.height = "auto";
        if (!isEmpty) {
            box.style.height = `${box.scrollHeight}px`;
        }
    });
</script>

<div class="flex h-full min-h-0 flex-col gap-4.5">
    <div class="flex flex-col gap-1.5">
        <div class="flex items-center justify-between gap-3">
            <h2 class="m-0 text-base font-semibold">Agent</h2>
            <WatchQualitySwitch enabled={watchQuality} onChange={onWatchQualityChange} />
        </div>
        {#if watchQuality === false}
            <div class="flex items-center gap-1.5 text-[13px] text-ink-2">
                <Icon name="bellOff" size={14} />
                Quality drops won&rsquo;t prompt the agent.
            </div>
        {/if}
    </div>

    <!--
        Rendered bottom-up, which keeps the newest entry in view without a scroll listener. The
        entry list and each block of tool calls are therefore laid out in reverse.
    -->
    <div class="flex min-h-96 flex-1 flex-col-reverse gap-4 overflow-y-auto pr-2">
        {#each entries as entry (entry.id)}
            {#if entry.kind === "tools"}
                <div class="relative flex flex-col-reverse">
                    <span class="absolute top-3 bottom-3 left-2 w-px bg-border" aria-hidden="true"
                    ></span>
                    {#each entry.tools as tool (tool.id)}
                        <div class="tool">
                            <span class="tool-glyph">
                                <Icon name="wrench" size={13} />
                                <span class="sr-only">Tool</span>
                            </span>
                            <span>{tool.message}</span>
                            <span class="num text-xs">{formatClock(tool.time)}</span>
                        </div>
                    {/each}
                </div>
            {:else if entry.kind === "fragment"}
                <div class="agent-prose">
                    <SvelteMarkdown source={entry.message} {extensions} {renderers} />
                    {#if entry.cutOff}<span class="cut">&hellip;</span>{/if}
                    {#if entry.id === streamingFragmentId}
                        <span class="caret" aria-hidden="true"></span>
                    {/if}
                </div>
            {:else if entry.kind === "user_message"}
                <div
                    class="max-w-[85%] self-end rounded-[12px_12px_4px_12px] bg-wash px-3.5 py-2.5 text-sm"
                >
                    {entry.message}
                </div>
            {:else if entry.kind === "qualitydrop"}
                <div class="grid grid-cols-[18px_1fr_auto] items-baseline gap-2.5">
                    <svg
                        width="18"
                        height="14"
                        viewBox="0 0 18 14"
                        aria-hidden="true"
                        class="self-center"
                    >
                        <line
                            x1="9"
                            x2="9"
                            y1="0"
                            y2="14"
                            stroke="var(--alert)"
                            stroke-width="2"
                            stroke-dasharray="3 2"
                        />
                    </svg>
                    <div>
                        <div class="text-sm font-semibold text-alert">
                            Quality dropped below {QUALITY_THRESHOLD}&nbsp;%
                        </div>
                        <div class="text-[13px] text-ink-2">So the agent was prompted.</div>
                    </div>
                    <span class="num text-xs text-ink-2">{formatClock(entry.time)}</span>
                </div>
            {:else if entry.kind === "interrupted"}
                <div class="divider">
                    <span>
                        <Icon name="stop" size={11} />
                        You stopped the agent at
                        <span class="num">{formatClock(entry.time)}</span>
                    </span>
                </div>
            {/if}
        {/each}
    </div>

    <form
        onsubmit={handleSubmit}
        class="flex items-end gap-2 rounded-[10px] border border-border bg-sheet py-1.5 pr-1.5 pl-3.5"
    >
        <label for="agent-message" class="sr-only">Message the agent</label>
        <textarea
            bind:this={box}
            id="agent-message"
            rows="1"
            bind:value={message}
            disabled={!isDone}
            onkeydown={handleKeydown}
            placeholder={isDone ? "Ask about the model or the stream" : "The agent is replying"}
            class="max-h-36 min-h-9 flex-1 resize-none border-0 bg-transparent py-2 text-sm text-ink placeholder:text-ink-2 focus:outline-none"
        ></textarea>
        {#if isDone}
            <button type="submit" class="btn solid" disabled={!message.trim()}>Send</button>
        {:else}
            <button type="button" class="btn warn-outline" disabled={isStopping} onclick={onStop}>
                <Icon name="stop" size={12} />
                Stop
            </button>
        {/if}
    </form>

    <p class="-mt-2.5 mb-0 text-end text-xs text-ink-2">
        Enter to send, Shift+Enter or Ctrl+Enter to insert new line
    </p>
</div>
