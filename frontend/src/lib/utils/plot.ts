import type { StreamPoint } from "$lib/dataStream.svelte";
import { formatClock } from "$lib/utils/time";

/**
 * Geometry for the lane plots. Every chart uses the same `0 0 1000 100` view box with
 * `preserveAspectRatio="none"`, and plots x by timestamp over the same window, so a drift lines up
 * across the stream lanes, the quality chart and the importance lanes.
 */
export const PLOT_WIDTH = 1000;
export const PLOT_HEIGHT = 100;

/** Where the grid lines and the time labels sit, as a share of the window. */
export const AXIS_FRACTIONS = [0, 0.25, 0.5, 0.75] as const;

export type PlotRange = {
    /** The end of the window, usually the current time. */
    now: number;
    windowMs: number;
    min: number;
    max: number;
    /** The top and bottom of the drawing area inside the view box. */
    top?: number;
    bottom?: number;
};

export function xAt(time: number, now: number, windowMs: number): number {
    return PLOT_WIDTH * (1 - (now - time) / windowMs);
}

function yAt(value: number, { min, max, top = 0, bottom = PLOT_HEIGHT }: PlotRange): number {
    const span = max - min;
    const unit = span === 0 ? 0.5 : (value - min) / span;
    return bottom - unit * (bottom - top);
}

/** The smallest and largest value in the window, padded so the line does not touch the edges. */
export function extentOf(points: StreamPoint[], padding = 0.08): { min: number; max: number } {
    if (points.length === 0) {
        return { min: 0, max: 1 };
    }

    let min = points[0].value;
    let max = points[0].value;
    for (const point of points) {
        min = Math.min(min, point.value);
        max = Math.max(max, point.value);
    }

    if (min === max) {
        return { min: min - 0.5, max: max + 0.5 };
    }

    const pad = (max - min) * padding;
    return { min: min - pad, max: max + pad };
}

/** The points that fall inside the window, plus the one before it so the line reaches the edge. */
export function pointsInWindow(
    points: StreamPoint[],
    now: number,
    windowMs: number,
): StreamPoint[] {
    const start = now - windowMs;
    const firstInside = points.findIndex((point) => point.time >= start);

    if (firstInside === -1) {
        return [];
    }

    return points.slice(Math.max(0, firstInside - 1));
}

/** An SVG path through the points of the window. */
export function linePath(points: StreamPoint[], range: PlotRange): string {
    const visible = pointsInWindow(points, range.now, range.windowMs);

    return visible
        .map(
            (point, index) =>
                `${index === 0 ? "M" : "L"}${xAt(point.time, range.now, range.windowMs).toFixed(1)} ` +
                `${yAt(point.value, range).toFixed(1)}`,
        )
        .join("");
}

/**
 * A closed SVG path filling the area between a horizontal threshold and the line, wherever the
 * line runs below the threshold. Values at or above it are clamped to the threshold, so those
 * stretches enclose no area and only the dips below it are shaded.
 */
export function belowThresholdPath(
    points: StreamPoint[],
    threshold: number,
    range: PlotRange,
): string | null {
    const visible = pointsInWindow(points, range.now, range.windowMs);

    if (visible.length === 0) {
        return null;
    }

    const thresholdY = yAt(threshold, range).toFixed(1);
    const x = (point: StreamPoint): string => xAt(point.time, range.now, range.windowMs).toFixed(1);

    const along = visible
        .map((point) => `L${x(point)} ${yAt(Math.min(point.value, threshold), range).toFixed(1)}`)
        .join("");

    return `M${x(visible[0])} ${thresholdY}${along}L${x(visible[visible.length - 1])} ${thresholdY}Z`;
}

/** Where the pen sits at the right end of a line, as a percentage of the plot height. */
export function penPosition(points: StreamPoint[], range: PlotRange): { top: string } | null {
    const last = points.at(-1);
    if (last === undefined || last.time < range.now - range.windowMs) {
        return null;
    }
    return { top: `${(yAt(last.value, range) / PLOT_HEIGHT) * 100}%` };
}

/** The y of a horizontal reference line, such as the 70 % quality threshold. */
export function lineAt(value: number, range: PlotRange): number {
    return yAt(value, range);
}

/** The zero line of a lane, or null when zero lies outside the shown range. */
export function zeroLine(range: PlotRange): number | null {
    return range.min < 0 && range.max > 0 ? yAt(0, range) : null;
}

/** The labels of the shared time axis: four times and "now". */
export function axisLabels(now: number, windowMs: number): { label: string; fraction: number }[] {
    return [
        ...AXIS_FRACTIONS.map((fraction) => ({
            fraction,
            label: formatClock(now - windowMs * (1 - fraction)),
        })),
        { fraction: 1, label: "now" },
    ];
}

/** Formats a current value for the right-hand column, with a real minus sign. */
export function formatValue(value: number, digits = 2): string {
    return `${value < 0 ? "−" : ""}${Math.abs(value).toFixed(digits)}`;
}
