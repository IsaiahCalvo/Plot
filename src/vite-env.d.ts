/// <reference types="vite/client" />

declare module "virtual:plot-actions" {
  const actions: readonly import("./agent/actions-catalog.ts").ActionEntry[];
  export default actions;
}
