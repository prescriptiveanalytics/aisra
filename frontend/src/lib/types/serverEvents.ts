export type ServerEventType =
    | "started"
    | "tool"
    | "fragment"
    | "qualitydrop"
    | "done"
    | "interrupted"
    | "reset"
    | "user_message";

export type ServerEvent = {
    /** Identifies the entry in the log, so appending one does not re-key the others. */
    id: number;
    type: ServerEventType;
    message?: string;
    /** When the event arrived, used for the stamp in the log and for the chart markers. */
    time: number;
    /** Set on the fragment that was cut off when the agent was stopped. */
    cutOff?: boolean;
};
