<script lang="ts">
    import ChatPanel from "$lib/components/ChatPanel.svelte";
    import DataStreamPanel from "$lib/components/DataStreamPanel.svelte";
    import FormulaBand from "$lib/components/FormulaBand.svelte";
    import ModelSection from "$lib/components/ModelSection.svelte";
    import UserControls from "$lib/components/UserControls.svelte";
    import type { ServerEvent } from "$lib/types/serverEvents";
    import { type ModalComponent, type ModalProps, modals } from "svelte-modals";
    import AddChartModal from "$lib/components/AddChartModal.svelte";
    import ResetModal from "$lib/components/ResetModal.svelte";
    import { apiFetch } from "$lib/auth.svelte";
    import { reloadPage } from "$lib/reload";
    import { openEventStream } from "$lib/sse";
    import { startClock } from "$lib/clock.svelte";
    import { connectDataStream } from "$lib/dataStream.svelte";
    import { activeMetrics, connectMetrics } from "$lib/metrics.svelte";
    import { connectActiveModel, modelsState, refreshModels } from "$lib/models.svelte";

    type ServerEventData = { message: string };

    let serverEvents = $state<ServerEvent[]>([]);
    let nextEventId = 0;
    let isDone = $state(true);
    let isStopping = $state(false);
    let monitorModelQuality = $state<boolean | null>(null);

    /**
     * When quality dropped below the threshold. The same times mark the stream lanes, the quality
     * chart and the importance lanes, so a drift lines up across every chart.
     */
    const driftTimes = $derived(
        serverEvents.filter((event) => event.type === "qualitydrop").map((event) => event.time),
    );

    type AgentSettings = { monitorModelQuality: boolean };

    async function loadAgentSettings(): Promise<void> {
        const res = await apiFetch("/api/chat/settings");
        if (res.ok) {
            monitorModelQuality = ((await res.json()) as AgentSettings).monitorModelQuality;
        }
    }

    async function handleMonitorModelQualityChange(enabled: boolean): Promise<void> {
        const previous = monitorModelQuality;
        monitorModelQuality = enabled;

        try {
            const res = await apiFetch("/api/chat/settings", {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ monitorModelQuality: enabled } satisfies AgentSettings),
            });
            if (!res.ok) {
                throw new Error(`Failed to update the agent settings: ${res.status}`);
            }
            monitorModelQuality = ((await res.json()) as AgentSettings).monitorModelQuality;
        } catch {
            monitorModelQuality = previous;
        }
    }

    $effect(() => {
        void loadAgentSettings();
    });

    /*
        The dashboard owns the streams that more than one column reads: the data stream feeds the
        lanes and colours the formula variables, the active model is written out in the band and
        charted in the models column, and its metrics give both the band's quality and that chart.
    */
    $effect(() => {
        void refreshModels();

        const sources = [
            startClock(),
            connectDataStream(),
            connectActiveModel(),
            connectMetrics(activeMetrics, null),
        ];
        return () => sources.forEach((source) => source.close());
    });

    let comparedModelIds = $state<number[]>([]);

    async function handleCompareModel(): Promise<void> {
        // Models are trained without the active model changing, so the list may be out of date. The
        // dialog and the compared rows read the same store, so a model picked here can be written out.
        if (await refreshModels()) {
            await modals.open(
                AddChartModal as unknown as ModalComponent<ModalProps<unknown>, object, "">,
                {
                    models: modelsState.residuals,
                    comparedModelIds,
                    onCompare: (modelId: number) => {
                        if (!comparedModelIds.includes(modelId)) {
                            comparedModelIds = [...comparedModelIds, modelId];
                        }
                    },
                },
            );
        }
    }

    async function handleReset(): Promise<void> {
        await modals.open(ResetModal as unknown as ModalComponent<ModalProps<unknown>, object, "">);
    }

    function stopComparing(modelId: number): void {
        comparedModelIds = comparedModelIds.filter((id) => id !== modelId);
    }

    function getMessage(data: string): string {
        return (JSON.parse(data) as ServerEventData).message;
    }

    $effect(() => {
        const eventSource = openEventStream("/api/token-stream");

        // Sent when the agent starts responding, and on (re)connecting while it is busy.
        eventSource.addEventListener("started", () => {
            isDone = false;
        });

        eventSource.addEventListener("tool", (event) => {
            isDone = false;
            serverEvents = [
                {
                    id: nextEventId++,
                    type: "tool",
                    message: getMessage(event.data as string),
                    time: Date.now(),
                },
                ...serverEvents,
            ];
        });

        eventSource.addEventListener("fragment", (event: MessageEvent) => {
            isDone = false;
            const fragment = getMessage(event.data as string);

            if (serverEvents.length > 0 && serverEvents[0].type === "fragment") {
                serverEvents[0].message += fragment;
            } else {
                serverEvents = [
                    { id: nextEventId++, type: "fragment", message: fragment, time: Date.now() },
                    ...serverEvents,
                ];
            }
        });

        eventSource.addEventListener("qualitydrop", () => {
            isDone = false;
            serverEvents = [
                { id: nextEventId++, type: "qualitydrop", time: Date.now() },
                ...serverEvents,
            ];
        });

        eventSource.addEventListener("done", () => {
            isDone = true;
            isStopping = false;
        });

        eventSource.addEventListener("interrupted", () => {
            isDone = true;
            isStopping = false;

            // The reply that was running ends mid-sentence, which the log shows with an ellipsis.
            if (serverEvents.length > 0 && serverEvents[0].type === "fragment") {
                serverEvents[0].cutOff = true;
            }

            serverEvents = [
                { id: nextEventId++, type: "interrupted", time: Date.now() },
                ...serverEvents,
            ];
        });

        // The application was reset (possibly from another client), so all state shown here is outdated.
        eventSource.addEventListener("reset", reloadPage);

        return () => {
            eventSource.close();
        };
    });

    function handleSendMessage(message: string): void {
        isDone = false;
        serverEvents = [
            { id: nextEventId++, type: "user_message", message, time: Date.now() },
            ...serverEvents,
        ];

        apiFetch("/api/chat", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ message }),
        })
            .then((res) => {
                // On 409, the agent is already busy, so it can still be stopped.
                if (!res.ok && res.status !== 409) {
                    isDone = true;
                }
            })
            .catch(() => {
                isDone = true;
            });
    }

    async function handleStop(): Promise<void> {
        isStopping = true;

        try {
            const res = await apiFetch("/api/chat/stop", { method: "POST" });
            if (!res.ok) {
                isStopping = false;
            } else if (!((await res.json()) as boolean)) {
                // Nothing was running, so no "interrupted" event will follow.
                isDone = true;
                isStopping = false;
            }
        } catch {
            isStopping = false;
        }
    }
</script>

<!--
    From 760 px up the dashboard fills the viewport and each column scrolls on its own, so the
    formula band and the message box stay in place. Below that it is one column and the page scrolls.
-->
<div class="dash flex min-h-dvh flex-col">
    <header
        class="flex flex-wrap items-center justify-between gap-4 border-b border-rule px-7 py-3.5"
    >
        <div class="flex items-baseline gap-3.5">
            <span class="m text-[26px] font-medium tracking-tight italic">AIsra</span>
            <span class="hide-compact text-[13px] text-ink-2">
                Agent for Interpretable Stream Regression and Analysis
            </span>
        </div>
        <div class="top-right">
            <button type="button" class="btn warn" onclick={handleReset}>Reset demo</button>
            <UserControls />
        </div>
    </header>

    <FormulaBand />

    <div class="cols flex-1">
        <section aria-label="Agent">
            <ChatPanel
                {serverEvents}
                {isDone}
                {isStopping}
                watchQuality={monitorModelQuality}
                onWatchQualityChange={handleMonitorModelQualityChange}
                onSendMessage={handleSendMessage}
                onStop={handleStop}
            />
        </section>

        <section aria-label="Data stream">
            <DataStreamPanel {driftTimes} />
        </section>

        <section aria-label="Models">
            <ModelSection
                {comparedModelIds}
                {driftTimes}
                watchQuality={monitorModelQuality !== false}
                onCompareModel={handleCompareModel}
                onStopComparing={stopComparing}
            />
        </section>
    </div>
</div>
