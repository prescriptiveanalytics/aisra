/** Formats a timestamp as `HH:MM:SS`, the stamp used on log entries and time axes. */
export function formatClock(timestamp: number = Date.now()): string {
    const date = new Date(timestamp);
    return (
        `${date.getHours().toString().padStart(2, "0")}` +
        `:${date.getMinutes().toString().padStart(2, "0")}` +
        `:${date.getSeconds().toString().padStart(2, "0")}`
    );
}
