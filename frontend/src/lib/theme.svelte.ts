export type ThemePreference = "light" | "dark" | "system";

export const THEME_PREFERENCES: readonly { value: ThemePreference; label: string }[] = [
    { value: "system", label: "Automatic" },
    { value: "light", label: "Light" },
    { value: "dark", label: "Dark" },
];

class ThemeState {
    /** Light is the default, because the demo is usually shown on a projector. */
    preference: ThemePreference = $state("light");
    current: "light" | "dark" = $state("light");
}

export const themeState = new ThemeState();
