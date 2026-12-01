import { openEventStream } from "$lib/sse";

export type StreamPoint = { time: number; value: number };

export type StreamSeries = {
    id: string;
    points: StreamPoint[];
};

/** The window the lanes and charts show, so a drift lines up across all of them. */
export const WINDOW_MS = 120_000;

/** Points older than the window plus this margin are dropped. */
const RETENTION_MS = WINDOW_MS + 30_000;

type DataPoint = { id: string; value: number };

class DataStreamState {
    series = $state<StreamSeries[]>([]);

    /** The position of a series in the stream, which decides its pen. -1 if it has not arrived. */
    indexOf(id: string): number {
        return this.series.findIndex((series) => series.id === id);
    }

    add(point: DataPoint, time: number): void {
        const existing = this.series.find((series) => series.id === point.id);

        if (existing) {
            existing.points.push({ time, value: point.value });
            this.prune(existing, time);
        } else {
            this.series.push({ id: point.id, points: [{ time, value: point.value }] });
        }
    }

    private prune(series: StreamSeries, now: number): void {
        const oldest = now - RETENTION_MS;
        // Points arrive in order, so dropping the leading ones is enough.
        let keepFrom = 0;
        while (keepFrom < series.points.length && series.points[keepFrom].time < oldest) {
            keepFrom++;
        }
        if (keepFrom > 0) {
            series.points.splice(0, keepFrom);
        }
    }
}

export const dataStreamState = new DataStreamState();

/**
 * Subscribes to the data stream. Meant to be called from an `$effect`, whose teardown closes the
 * returned source.
 */
export function connectDataStream(): { close: () => void } {
    const eventSource = openEventStream("/api/data-stream");

    eventSource.onmessage = (event: MessageEvent): void => {
        dataStreamState.add(JSON.parse(event.data as string) as DataPoint, Date.now());
    };

    return eventSource;
}
