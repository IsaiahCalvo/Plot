/** What Plot's desktop app gives its page (desktop/preload.cjs). All but `platform` came with KAL-1078. */
interface DesktopDrive {
  start(): Promise<string>;
  open(url: string): Promise<{ result: string; code: string | null } | null>;
  cancel(): void;
}

interface Window {
  kalvoeDesktop?: {
    platform: string;
    signInReturn?: (backPage: string) => Promise<string>;
    drive?: DesktopDrive;
  };
}
