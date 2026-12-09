import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: ["src/test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    restoreMocks: true,
    // Full-app UI tests (render App, navigate, record) take 1–3 s alone and exceed the
    // 5 s default when agents compile in parallel. A real hang still fails at 15 s.
    testTimeout: 15_000,
  },
});
