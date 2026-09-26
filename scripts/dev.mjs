import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const vite = path.join(repo, "node_modules", "vite", "bin", "vite.js");
const child = spawn(
  process.execPath,
  [vite, "--host", "127.0.0.1", "--port", "5173", "--strictPort", "--open", "/?plot=Plot%20Test/Test.plt"],
  { cwd: repo, stdio: "inherit" },
);
child.on("exit", (code) => process.exit(code ?? 0));
