// Hosted demo entry: answer `/api/*` in the browser first, then start the app.
import "../styles/app.css";
import "./demo.css";
import { installDemoApi } from "./demo-api.ts";
import seed from "./demo-job.json";

await installDemoApi({
  seeds: { "Demo Office/Demo Office.plt": seed },
  open: { jobFolder: "Demo Office", openPath: "Demo Office/Demo Office.plt", selectedSheetId: "B1" },
});
// The hosted demo has no job files on disk to share: no Survey sign-in here (KAL-580).
(globalThis as { plotSuiteOff?: boolean }).plotSuiteOff = true;
await import("../main.ts");
