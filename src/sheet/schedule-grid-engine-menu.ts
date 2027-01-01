import type jSuites from "jsuites";

type ContextMenu = typeof jSuites.contextmenu;

/**
 * The grid calls `close` on its built-in menu even when Plot supplies every
 * menu. jSuites registers a window mousewheel listener for each of those
 * unused menus and gives it no teardown. The listener retains the grid.
 */
export function plotGridContextMenu(create: ContextMenu): ContextMenu {
  return (element, options) => {
    if (!element.classList.contains("jss_contextmenu")) return create(element, options);
    const menu: ReturnType<ContextMenu> = {
      type: "contextmenu",
      options,
      close() {},
      create() {},
      open() {},
      isOpened: () => false,
    };
    Object.assign(element, { contextmenu: menu });
    return menu;
  };
}
