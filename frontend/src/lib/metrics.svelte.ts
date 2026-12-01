import { WINDOW_MS, type StreamPoint } from "$lib/dataStream.svelte";
import { openEventStream } from "$lib/sse";

const RETENTION_MS = WINDOW_MS + 30_000;

type ModelMetrics = {
    /** A share between 0 and 1; the charts show it as a percentage. */
    quality: number;
    featureImportances: { feature: string; importance: number }[] | null;
};

export type ImportanceSeries = { feature: string; points: StreamPoint[] };

/** The quality and feature importance of one model over time. */
export class MetricsSeries {
    quality = $state<StreamPoint[]>([]);
    importances = $state<ImportanceSeries[]>([]);

    get latestQuality(): number | null {
        return this.quality.at(-1)?.value ?? null;
    }

    add(metrics: ModelMetrics, time: number): void {
        this.quality.push({ time, value: metrics.quality * 100 });
        this.prune(this.quality, time);

        for (const { feature, importance } of metrics.featureImportances ?? []) {
            let series = this.importances.find((candidate) => candidate.feature === feature);
            if (!series) {
                series = { feature, points: [] };
                this.importances.push(series);
            }
            series.points.push({ time, value: importance });
            this.prune(series.points, time);
        }
    }

    clear(): void {
        this.quality = [];
        this.importances = [];
    }

    private prune(points: StreamPoint[], now: number): void {
        const oldest = now - RETENTION_MS;
        let keepFrom = 0;
        while (keepFrom < points.length && points[keepFrom].time < oldest) {
            keepFrom++;
        }
        if (keepFrom > 0) {
            points.splice(0, keepFrom);
        }
    }
}

/**
 * Subscribes to the metrics of one model, or of the active model when `modelId` is null. Meant to
 * be called from an `$effect`, whose teardown closes the returned source.
 */
export function connectMetrics(
    series: MetricsSeries,
    modelId: number | null,
): { close: () => void } {
    const query = modelId === null ? "" : `?modelId=${modelId}`;
    const eventSource = openEventStream(`/api/metrics-stream${query}`);

    eventSource.onmessage = (event: MessageEvent): void => {
        series.add(JSON.parse(event.data as string) as ModelMetrics, Date.now());
    };

    return eventSource;
}

/**
 * The metrics of the active model. Shared, because the formula band shows the latest quality while
 * the models column charts the same stream.
 */
export const activeMetrics = new MetricsSeries();
