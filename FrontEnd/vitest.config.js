import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{js,jsx}"],
    maxWorkers: 2,
    setupFiles: ["./src/testSetup.js"],
    restoreMocks: true,
  },
});
