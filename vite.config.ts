import { defineConfig } from "vitest/config";
import { plotLocalApi } from "./src/node/local-api.ts";

export default defineConfig({
  plugins: [plotLocalApi()],
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
  },
  test: {
    environment: "node",
    include: ["test/**/*.test.ts"],
  },
});
