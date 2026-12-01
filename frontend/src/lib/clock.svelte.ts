/**
 * The current time, shared by every chart so they plot the same window and a drift lines up across
 * all of them. It also makes the lanes scroll while no new point arrives.
 */
class Clock {
    now = $state(Date.now());
}

export const clock = new Clock();

const TICK_MS = 250;

/**
 * Starts the shared clock. Meant to be called from an `$effect`, whose teardown stops it.
 */
export function startClock(): { close: () => void } {
    const interval = setInterval(() => (clock.now = Date.now()), TICK_MS);
    return { close: () => clearInterval(interval) };
}
