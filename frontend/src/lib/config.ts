import { env } from "$env/dynamic/public";

export const apiBase = env.PUBLIC_API_URL ?? "";

/**
 * The quality below which the agent is prompted, as a percentage. Mirrors the threshold in the
 * backend's `LlmClient`, which is not exposed over the API.
 */
export const QUALITY_THRESHOLD = 70;
