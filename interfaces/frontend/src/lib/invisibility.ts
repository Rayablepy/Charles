export const INVISIBILITY_STORAGE_KEY = "localagent-invisibility";

export type InvisibilitySettings = {
  desktop: boolean;
  collapsed: boolean;
  taskbar: boolean;
};

export const DEFAULT_INVISIBILITY: InvisibilitySettings = {
  desktop: true,
  collapsed: true,
  taskbar: true,
};

export function readInvisibility(): InvisibilitySettings {
  if (typeof window === "undefined") return DEFAULT_INVISIBILITY;
  try {
    const stored = JSON.parse(
      localStorage.getItem(INVISIBILITY_STORAGE_KEY) ?? "null",
    ) as Partial<InvisibilitySettings> | null;
    return {
      desktop:
        typeof stored?.desktop === "boolean"
          ? stored.desktop
          : DEFAULT_INVISIBILITY.desktop,
      collapsed:
        typeof stored?.collapsed === "boolean"
          ? stored.collapsed
          : DEFAULT_INVISIBILITY.collapsed,
      taskbar:
        typeof stored?.taskbar === "boolean"
          ? stored.taskbar
          : DEFAULT_INVISIBILITY.taskbar,
    };
  } catch {
    return DEFAULT_INVISIBILITY;
  }
}

export function applyInvisibility(settings: InvisibilitySettings) {
  localStorage.setItem(INVISIBILITY_STORAGE_KEY, JSON.stringify(settings));
  void window.charles?.setInvisibility?.(settings)?.catch(() => {});
}
