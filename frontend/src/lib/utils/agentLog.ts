import type { ServerEvent, ServerEventType } from "$lib/types/serverEvents";

/**
 * An entry of the agent log. Every field is always present, so the log renders by `kind` alone
 * without narrowing a union inside the markup.
 */
export type LogEntry = {
    /** The id of the event the entry starts with. */
    id: number;
    /** "tools" for a block of consecutive tool calls, otherwise the event's own type. */
    kind: "tools" | ServerEventType;
    /** The tool calls of a block, newest first; empty for every other kind. */
    tools: ServerEvent[];
    /** The prose of a fragment, or the text of a user message; empty for every other kind. */
    message: string;
    /** When the event arrived. */
    time: number;
    /** Whether a fragment was cut off by a stop. */
    cutOff: boolean;
};

/**
 * Groups the events of the log, joining consecutive tool calls into one block so a thread line can
 * run behind their icons. The order of `events` is kept, which is newest first, because the log is
 * laid out bottom-up so it stays anchored to the newest entry.
 */
export function groupLogEntries(events: ServerEvent[]): LogEntry[] {
    const entries: LogEntry[] = [];

    for (const event of events) {
        const last = entries.at(-1);

        if (event.type === "tool" && last?.kind === "tools") {
            last.tools.push(event);
            continue;
        }

        entries.push({
            id: event.id,
            kind: event.type === "tool" ? "tools" : event.type,
            tools: event.type === "tool" ? [event] : [],
            message: event.message ?? "",
            time: event.time,
            cutOff: event.cutOff === true,
        });
    }

    return entries;
}
