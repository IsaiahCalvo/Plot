// Hosted demo entry: answer `/api/*` in the browser first, then start the app.
import "../styles/app.css";
import "./demo.css";
import { installDemoApi } from "./demo-api.ts";

installDemoApi();
await import("../main.ts");
