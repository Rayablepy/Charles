export {};

declare global {
  interface Window {
    charles?: {
      platform: string;
      getHudMode: () => Promise<boolean>;
      setHudMode: (enabled: boolean) => Promise<boolean>;
      setHudHeight: (height: number) => Promise<boolean>;
      setInvisibility: (settings: {
        desktop: boolean;
        collapsed: boolean;
        taskbar: boolean;
      }) => Promise<boolean>;
    };
  }
}
