<script lang="ts">
    import ConfigField from "$lib/components/ConfigField.svelte";
    import Dialog from "$lib/components/Dialog.svelte";
    import Formula from "$lib/components/Formula.svelte";
    import Icon from "$lib/components/Icon.svelte";
    import {
        generatorState,
        getConfig,
        getDefaultConfig,
        restart,
        saveConfig,
        start,
    } from "$lib/dataGenerator.svelte";
    import {
        EXPRESSION_KEY,
        GENERATOR_SECTIONS,
        SERIES_TYPE_LABELS,
        SERIES_TYPES,
        createSeries,
        groupSeriesFields,
        isStreamingType,
        type DataGeneratorConfig,
        type SeriesConfig,
        type SeriesType,
    } from "$lib/types/dataGenerator";
    import { splitVariableName } from "$lib/utils/parseExpression";
    import { penClass, penColor } from "$lib/utils/series";

    const { isOpen, close }: { isOpen: boolean; close: () => void } = $props();

    let config = $state<DataGeneratorConfig | null>(null);
    let mode = $state<"form" | "json">("form");
    let jsonText = $state("");
    let error = $state<string | null>(null);
    let busy = $state(false);

    /** Which page the right pane shows: the generator, or the series with this key. */
    let page = $state<"generator" | number>("generator");

    // Stable keys for series, so local input state survives adding and removing series.
    const seriesKeys = new WeakMap<SeriesConfig, number>();
    let nextSeriesKey = 0;

    function seriesKey(series: SeriesConfig): number {
        let key = seriesKeys.get(series);
        if (key === undefined) {
            key = nextSeriesKey++;
            seriesKeys.set(series, key);
        }
        return key;
    }

    const running = $derived(generatorState.status?.status === "running");
    const streaming = $derived(isStreamingType(config?.generator.type ?? null));

    const seriesList = $derived(config?.series ?? []);

    const selectedIndex = $derived(
        page === "generator" ? -1 : seriesList.findIndex((series) => seriesKey(series) === page),
    );
    const selected = $derived(selectedIndex >= 0 ? seriesList[selectedIndex] : null);

    const selectedGroups = $derived(selected ? groupSeriesFields(selected.seriesType) : []);

    const hasExpression = $derived(selected !== null && EXPRESSION_KEY in selected);

    const selectedLabel = $derived(
        splitVariableName(typeof selected?.id === "string" ? selected.id : ""),
    );

    /** The noise the generator adds on top of the expression, written next to the preview. */
    const noise = $derived(
        typeof selected?.stdDev === "number" && selected.stdDev !== 0
            ? { mean: typeof selected.mean === "number" ? selected.mean : 0, sd: selected.stdDev }
            : null,
    );

    $effect(() => {
        void load(getConfig);
    });

    async function load(loader: typeof getConfig): Promise<void> {
        busy = true;
        const result = await loader();
        busy = false;

        if (result.ok) {
            config = result.value;
            jsonText = JSON.stringify(result.value, null, 4);
            error = null;
            page = "generator";
        } else {
            error = result.error;
        }
    }

    function parseJson(): DataGeneratorConfig | null {
        try {
            const parsed = JSON.parse(jsonText) as DataGeneratorConfig;
            if (typeof parsed !== "object" || parsed === null || !Array.isArray(parsed.series)) {
                error = "The JSON must be an object with 'generator' and 'series'.";
                return null;
            }
            error = null;
            return parsed;
        } catch (e) {
            error = `Invalid JSON: ${(e as Error).message}`;
            return null;
        }
    }

    function switchMode(next: "form" | "json"): void {
        if (next === mode) {
            return;
        }

        if (next === "json") {
            jsonText = JSON.stringify(config, null, 4);
        } else {
            const parsed = parseJson();
            if (!parsed) {
                return;
            }
            config = parsed;
            page = "generator";
        }

        mode = next;
    }

    function currentConfig(): DataGeneratorConfig | null {
        // The snapshot is typed via `unknown` because the recursive config type is too deep for `Snapshot<T>`.
        const value =
            mode === "json"
                ? parseJson()
                : ($state.snapshot(config as unknown) as DataGeneratorConfig | null);

        // The form has a single field for both, so the title always follows the ID.
        for (const series of value?.series ?? []) {
            series.title = series.id;
        }

        return value;
    }

    async function save(then?: "start" | "restart"): Promise<void> {
        const value = currentConfig();
        if (!value) {
            return;
        }

        busy = true;
        let result = await saveConfig(value);
        if (result.ok && then) {
            result = await (then === "start" ? start() : restart());
        }
        busy = false;

        if (result.ok) {
            close();
        } else {
            error = result.error;
        }
    }

    function addSeries(): void {
        if (!config) {
            return;
        }

        const series = createSeries("ME");
        series.id = `s${config.series.length + 1}`;
        series.rank = config.series.length + 1;
        config.series.push(series);
        page = seriesKey(config.series[config.series.length - 1]);
    }

    function removeSeries(): void {
        if (config && selectedIndex >= 0) {
            config.series.splice(selectedIndex, 1);
            page = "generator";
        }
    }

    function setExpression(expression: string): void {
        if (config && selectedIndex >= 0) {
            config.series[selectedIndex][EXPRESSION_KEY] = expression;
        }
    }

    function changeSeriesType(type: SeriesType): void {
        if (config && selectedIndex >= 0) {
            config.series[selectedIndex] = createSeries(type, config.series[selectedIndex]);
            page = seriesKey(config.series[selectedIndex]);
        }
    }
</script>

<Dialog {isOpen} {close} labelledBy="configure-title" class="h-210 max-h-full max-w-225">
    <div class="flex items-center justify-between gap-4 border-b border-rule px-6 py-5">
        <h2 id="configure-title" class="dialog-title">Configure the stream</h2>
        <div class="flex items-center gap-2.5">
            <div class="seg" role="group" aria-label="Editor">
                <button
                    type="button"
                    aria-pressed={mode === "form"}
                    onclick={() => switchMode("form")}
                >
                    Form
                </button>
                <button
                    type="button"
                    aria-pressed={mode === "json"}
                    onclick={() => switchMode("json")}
                >
                    JSON
                </button>
            </div>
            <button type="button" class="icon" onclick={close} aria-label="Close">
                <Icon name="close" size={16} />
            </button>
        </div>
    </div>

    {#if config === null}
        <div class="flex-1 p-6 text-ink-2">
            {busy ? "Loading the configuration…" : (error ?? "No configuration available.")}
        </div>
    {:else if mode === "json"}
        <div class="min-h-0 flex-1 p-6">
            <textarea
                bind:value={jsonText}
                spellcheck="false"
                aria-label="Configuration JSON"
                class="size-full resize-none rounded-md border border-border bg-paper p-3 font-mono text-sm text-ink"
            ></textarea>
        </div>
    {:else}
        <div class="grid min-h-0 flex-1 grid-cols-[200px_minmax(0,1fr)]">
            <nav
                class="nav flex flex-col gap-0.5 overflow-y-auto border-r border-rule bg-paper px-3 py-4"
                aria-label="Sections"
            >
                <button
                    type="button"
                    aria-current={page === "generator"}
                    onclick={() => (page = "generator")}
                >
                    Generator
                </button>

                <div class="px-3 pt-3.5 pb-1.5 text-xs text-ink-2">Series</div>

                {#each seriesList as series, index (seriesKey(series))}
                    {@const label = splitVariableName(
                        typeof series.id === "string" ? series.id : "",
                    )}
                    <button
                        type="button"
                        aria-current={page === seriesKey(series)}
                        onclick={() => (page = seriesKey(series))}
                    >
                        <span class="m w-6 flex-none text-lg" style:color={penColor(index)}>
                            <i>{label.base}</i>{#if label.subscript}<sub>{label.subscript}</sub
                                >{/if}
                        </span>
                        <span class="m truncate">
                            {typeof series[EXPRESSION_KEY] === "string"
                                ? series[EXPRESSION_KEY]
                                : series.seriesType}
                        </span>
                    </button>
                {/each}

                <button type="button" class="btn quiet mt-2 justify-start" onclick={addSeries}>
                    <Icon name="plus" size={14} />
                    Add series
                </button>
            </nav>

            <div class="min-h-0 overflow-y-auto px-7 pt-5 pb-2">
                {#if page === "generator"}
                    {#if !streaming}
                        <p class="mt-0 mb-2 text-sm text-alert">
                            File generation types write to a file inside the generator container. No
                            data reaches AIsra.
                        </p>
                    {/if}
                    {#each GENERATOR_SECTIONS as section (section.title)}
                        {#if section.streaming === undefined || section.streaming === streaming}
                            <div class="grp">
                                <h3>{section.title}</h3>
                                {#each section.fields as field (field.key)}
                                    <ConfigField
                                        {field}
                                        idPrefix="generator"
                                        bind:value={config.generator[field.key]}
                                    />
                                {/each}
                            </div>
                        {/if}
                    {/each}
                {:else if selected !== null}
                    {#if hasExpression}
                        <div class="pb-4.5">
                            <div class="f">
                                <label for="series-expression">Expression</label>
                                <input
                                    id="series-expression"
                                    class="m h-11 text-lg"
                                    value={typeof selected[EXPRESSION_KEY] === "string"
                                        ? selected[EXPRESSION_KEY]
                                        : ""}
                                    onchange={(e) => setExpression(e.currentTarget.value)}
                                />
                            </div>
                            <!-- The expression as it reads, with the noise the generator adds. -->
                            <div class="m mt-2.5 text-[22px]">
                                <span class={penClass(selectedIndex)}>
                                    <i>{selectedLabel.base}</i>{#if selectedLabel.subscript}<sub
                                            >{selectedLabel.subscript}</sub
                                        >{/if}
                                </span>
                                =
                                <Formula
                                    expression={typeof selected[EXPRESSION_KEY] === "string"
                                        ? selected[EXPRESSION_KEY]
                                        : ""}
                                />
                                {#if noise}
                                    + <i>&epsilon;</i>,
                                    <span class="text-[17px] text-ink-2">
                                        <i>&epsilon;</i> &#x223C; &#x1D4A9;({noise.mean},
                                        <span class="num">{noise.sd}</span><sup>2</sup>)
                                    </span>
                                {/if}
                            </div>
                        </div>
                    {/if}

                    {#each selectedGroups as group (group.title)}
                        <div class="grp">
                            <h3>{group.title}</h3>
                            {#if group.title === "Signal"}
                                <div class="f">
                                    <label for="series-type">Type</label>
                                    <select
                                        id="series-type"
                                        value={selected.seriesType}
                                        onchange={(e) =>
                                            changeSeriesType(e.currentTarget.value as SeriesType)}
                                    >
                                        {#each SERIES_TYPES as type (type)}
                                            <option value={type}>{SERIES_TYPE_LABELS[type]}</option>
                                        {/each}
                                    </select>
                                </div>
                            {/if}
                            {#each group.fields as field (field.key)}
                                <ConfigField
                                    {field}
                                    idPrefix="series-{page}"
                                    bind:value={config.series[selectedIndex][field.key]}
                                />
                            {/each}
                        </div>
                    {/each}

                    <div class="border-t border-rule pt-2 pb-5">
                        <button type="button" class="btn warn pl-0" onclick={removeSeries}>
                            Remove series
                            <span class="m">
                                <i>{selectedLabel.base}</i>{#if selectedLabel.subscript}<sub
                                        >{selectedLabel.subscript}</sub
                                    >{/if}
                            </span>
                        </button>
                    </div>
                {/if}
            </div>
        </div>
    {/if}

    <div
        class="flex flex-wrap items-center justify-between gap-4 border-t border-rule bg-paper px-6 py-3.5"
    >
        <span class="min-w-0 text-[13px]">
            {#if error}
                <span class="text-alert">{error}</span>
            {:else if running}
                <span class="flex items-center gap-2 text-ink-2">
                    <span class="size-2 flex-none rounded-full bg-live"></span>
                    Streaming. Saved changes apply on restart.
                </span>
            {/if}
        </span>
        <div class="flex flex-wrap justify-end gap-2">
            <button
                type="button"
                class="btn quiet"
                disabled={busy}
                onclick={async () => {
                    mode = "form";
                    await load(getDefaultConfig);
                }}
            >
                Restore defaults
            </button>
            <button
                type="button"
                class="btn"
                disabled={busy || config === null}
                onclick={() => save()}
            >
                Save
            </button>
            <button
                type="button"
                class="btn solid"
                disabled={busy || config === null}
                onclick={() => save(running ? "restart" : "start")}
            >
                {running ? "Save and restart" : "Save and start"}
            </button>
        </div>
    </div>
</Dialog>
