import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:31725";
export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.e2e.ts",
  forbidOnly: true,
  timeout: 30000,
  globalTimeout: 240000,
  workers: 2,
  use: { baseURL, serviceWorkers: "block", trace: "retain-on-failure" },
  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
    { name: "firefox", use: { browserName: "firefox" } },
    { name: "webkit", use: { browserName: "webkit" } },
  ],
  webServer: [
    ...[true, false].map((approved) => ({
      command: `node e2e/live-server.cjs --production${approved ? " --depth" : ""}`,
      port: approved ? 31738 : 31739,
      reuseExistingServer: false,
      env: {
        VERCEL: "1",
        VERCEL_ENV: "production",
        PULSE_MODE: "live",
        PULSE_REDISTRIBUTION_APPROVED: "true",
        PULSE_DEPTH_REDISTRIBUTION_APPROVED: String(approved),
        PULSE_PUBLIC_DEPTH: "true",
        PULSE_LOCAL_DEPTH: "false",
        NEXT_TELEMETRY_DISABLED: "1",
      },
    })),
    {
      command: "pnpm start -H 127.0.0.1 -p 31725",
      url: baseURL,
      reuseExistingServer: false,
      timeout: 60000,
      env: { PULSE_MODE: "demo", PULSE_E2E: "1", NEXT_TELEMETRY_DISABLED: "1" },
    },
    {
      command: "node e2e/live-server.cjs",
      port: 31726,
      reuseExistingServer: false,
      env: {
        PULSE_MODE: "live",
        PULSE_E2E: "0",
        PULSE_LOCAL_DEPTH: "false",
        NEXT_TELEMETRY_DISABLED: "1",
      },
    },
    {
      command: "node e2e/live-server.cjs --depth",
      port: 31737,
      reuseExistingServer: false,
      env: {
        PULSE_MODE: "live",
        PULSE_LOCAL_DEPTH: "true",
        NEXT_TELEMETRY_DISABLED: "1",
      },
    },
  ],
});
