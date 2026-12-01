import ReconnectingEventSource from "reconnecting-eventsource";
import { apiBase } from "$lib/config";

/**
 * Opens a server-sent event stream on the backend with the auth cookie attached.
 * Meant to be called from an `$effect`, whose teardown closes the returned source.
 */
export function openEventStream(path: string): ReconnectingEventSource {
    return new ReconnectingEventSource(`${apiBase}${path}`, { withCredentials: true });
}
