import jspreadsheet from "jspreadsheet-ce";
import jSuites from "jsuites";
import { plotGridContextMenu } from "./schedule-grid-engine-menu.ts";

/** The spreadsheet engine: only `grid-engine.ts` asks for this file, and it asks late. */
jSuites.contextmenu = plotGridContextMenu(jSuites.contextmenu);

export { jspreadsheet };
