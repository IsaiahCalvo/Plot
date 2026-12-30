// Plot's types for Survey's nativeContextMenuGuard.js (copied byte for byte; see README.md).
export declare const APP_CONTEXT_MENU_EVENT: string;
export declare function installNativeContextMenuGuard(win?: Window | null): () => void;
export declare function nativeMenuPlan(event: object, options?: { touch?: boolean; selection?: Selection | null; desktopSpelling?: boolean }): { block: boolean; menu: null | { kind: "selection"; text: string } | { kind: "link"; href: string } };
