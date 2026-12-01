import { apiFetch } from "$lib/auth.svelte";
import { openEventStream } from "$lib/sse";

export type ResidualModel = { id: number; model: string };

/**
 * The active model and the trained models. Shared, because the formula band writes out the active
 * model while the models column charts it and the dialogs list all of them.
 */
class ModelsState {
    activeId = $state<number | null>(null);

    /** When the active model changed, which the quality chart marks with a vertical line. */
    switches = $state<{ id: number; time: number }[]>([]);

    /** Trained once on the first data and never retrained, so it is fetched once. */
    base = $state<string | null>(null);

    residuals = $state<ResidualModel[]>([]);

    get activeResidual(): string | null {
        return this.residuals.find((model) => model.id === this.activeId)?.model ?? null;
    }

    setActive(id: number | null): void {
        if (id === this.activeId) {
            return;
        }

        // The first value arrives on connecting and is the state as it already was, not a switch.
        if (id !== null && this.activeId !== null) {
            this.switches.push({ id, time: Date.now() });
        }

        this.activeId = id;
    }
}

export const modelsState = new ModelsState();

/** Fetches the trained models. Returns whether the residual models could be fetched. */
export async function refreshModels(): Promise<boolean> {
    const [residuals, base] = await Promise.all([
        apiFetch("/api/models"),
        apiFetch("/api/models/base"),
    ]);

    if (residuals.ok) {
        modelsState.residuals = (await residuals.json()) as ResidualModel[];
    }

    // 404 until the base model has been trained, which the band shows as a plain R(x).
    if (base.ok) {
        modelsState.base = ((await base.json()) as { model: string }).model;
    }

    return residuals.ok;
}

/**
 * Follows the active model. Meant to be called from an `$effect`, whose teardown closes the
 * returned source.
 */
export function connectActiveModel(): { close: () => void } {
    const eventSource = openEventStream("/api/current-model");

    eventSource.onmessage = (event: MessageEvent): void => {
        const data = event.data as string;
        modelsState.setActive(data === "null" ? null : Number.parseInt(data));
        // A new active model usually means a newly trained residual model.
        void refreshModels();
    };

    return eventSource;
}
