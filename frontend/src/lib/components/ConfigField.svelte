<script lang="ts">
    import type { ConfigValue, Driver, FieldDescriptor } from "$lib/types/dataGenerator";

    // `value` is reassigned as a bindable prop, so the props can't be destructured with `const`.
    /* eslint-disable prefer-const */
    let {
        field,
        value = $bindable(),
        idPrefix,
    }: {
        field: FieldDescriptor;
        value: ConfigValue | undefined;
        idPrefix: string;
    } = $props();
    /* eslint-enable prefer-const */

    const inputId = $derived(`${idPrefix}-${field.key}`);

    /** Numeric fields are set in tabular figures, so columns of values line up. */
    const numeric = $derived(
        field.kind === "number" ||
            field.kind === "integer" ||
            field.kind === "numberList" ||
            field.kind === "integerList",
    );

    function formatList(list: ConfigValue | undefined, separator: string): string {
        return Array.isArray(list) ? list.join(separator) : "";
    }

    function parseList(text: string, separator: RegExp, isNumeric: boolean): ConfigValue {
        const parts = text
            .split(separator)
            .map((part) => part.trim())
            .filter((part) => part.length > 0);

        if (parts.length === 0) {
            // Lists with a list as default value are required by the generator (e.g. AR coefficients).
            return Array.isArray(field.defaultValue) ? [] : null;
        }

        return isNumeric ? parts.map(Number) : parts;
    }

    function setNumber(text: string): void {
        if (text.trim() === "") {
            value = null;
            return;
        }

        const number = Number(text);
        value = field.kind === "integer" ? Math.trunc(number) : number;
    }

    function setText(text: string): void {
        // Optional text fields are omitted rather than sent as empty strings.
        value = text === "" && field.defaultValue === null ? null : text;
    }

    const drivers = $derived(Array.isArray(value) ? (value as unknown as Driver[]) : []);

    function setDrivers(next: Driver[]): void {
        value = next.length > 0 ? (next as unknown as ConfigValue) : null;
    }

    function updateDriver(index: number, patch: Partial<Driver>): void {
        setDrivers(drivers.map((driver, i) => (i === index ? { ...driver, ...patch } : driver)));
    }

    function parseCoefficients(text: string): number[] | null {
        return parseList(text, /,/, true) as number[] | null;
    }
</script>

{#if field.kind === "boolean"}
    <label class="flex cursor-pointer items-start gap-2.5 text-sm">
        <input
            id={inputId}
            type="checkbox"
            class="mt-0.5 size-4.5 accent-ink"
            checked={value === true}
            onchange={(e) => (value = e.currentTarget.checked)}
        />
        <span>
            <span class="block">{field.label}</span>
            {#if field.hint}
                <span class="block text-xs text-ink-2">{field.hint}</span>
            {/if}
        </span>
    </label>
{:else}
    <div class="f" class:col-span-2={field.kind === "drivers" || field.kind === "lines"}>
        <label for={inputId}>{field.label}</label>

        {#if field.kind === "select"}
            <select
                id={inputId}
                value={value ?? ""}
                onchange={(e) => (value = e.currentTarget.value)}
            >
                {#each field.options ?? [] as option (option)}
                    <option value={option}>{option}</option>
                {/each}
            </select>
        {:else if field.kind === "number" || field.kind === "integer"}
            <input
                id={inputId}
                type="number"
                step={field.kind === "integer" ? 1 : "any"}
                class="num"
                value={typeof value === "number" ? value : ""}
                onchange={(e) => setNumber(e.currentTarget.value)}
            />
        {:else if field.kind === "datetime"}
            <input
                id={inputId}
                type="datetime-local"
                step="0.001"
                class="num"
                value={typeof value === "string" ? value : ""}
                onchange={(e) => (value = e.currentTarget.value)}
            />
        {:else if field.kind === "numberList" || field.kind === "integerList" || field.kind === "stringList"}
            <input
                id={inputId}
                type="text"
                class={numeric ? "num" : undefined}
                value={formatList(value, ", ")}
                onchange={(e) =>
                    (value = parseList(e.currentTarget.value, /,/, field.kind !== "stringList"))}
            />
        {:else if field.kind === "lines"}
            <textarea
                id={inputId}
                rows="3"
                class="font-mono"
                value={formatList(value, "\n")}
                onchange={(e) => (value = parseList(e.currentTarget.value, /\r?\n/, false))}
            ></textarea>
        {:else if field.kind === "drivers"}
            <div class="flex flex-col gap-2">
                {#each drivers as driver, index (index)}
                    <div class="flex flex-wrap items-end gap-2">
                        <div class="f w-28">
                            <label for="{inputId}-{index}-id">Series ID</label>
                            <input
                                id="{inputId}-{index}-id"
                                type="text"
                                value={driver.id}
                                onchange={(e) => updateDriver(index, { id: e.currentTarget.value })}
                            />
                        </div>
                        <div class="f flex-1">
                            <label for="{inputId}-{index}-p">p</label>
                            <input
                                id="{inputId}-{index}-p"
                                type="text"
                                class="num"
                                value={driver.p?.join(", ") ?? ""}
                                onchange={(e) =>
                                    updateDriver(index, {
                                        p: parseCoefficients(e.currentTarget.value),
                                    })}
                            />
                        </div>
                        <div class="f flex-1">
                            <label for="{inputId}-{index}-q">q</label>
                            <input
                                id="{inputId}-{index}-q"
                                type="text"
                                class="num"
                                value={driver.q?.join(", ") ?? ""}
                                onchange={(e) =>
                                    updateDriver(index, {
                                        q: parseCoefficients(e.currentTarget.value),
                                    })}
                            />
                        </div>
                        <button
                            type="button"
                            class="btn warn"
                            onclick={() => setDrivers(drivers.filter((_, i) => i !== index))}
                        >
                            Remove
                        </button>
                    </div>
                {/each}
                <button
                    type="button"
                    class="btn quiet self-start"
                    onclick={() => setDrivers([...drivers, { id: "", p: [0.5], q: null }])}
                >
                    Add driver
                </button>
            </div>
        {:else}
            <input
                id={inputId}
                type="text"
                value={typeof value === "string" ? value : ""}
                onchange={(e) => setText(e.currentTarget.value)}
            />
        {/if}

        {#if field.hint}
            <span class="hint">{field.hint}</span>
        {/if}
    </div>
{/if}
