import { afterEach, expect, it, vi } from "vitest";
import { localLive } from "./mode";

afterEach(() => {
  vi.unstubAllEnvs();
});

it("restricts hosted live data to the designated preview deployment", () => {
  const host = "pulse-test.vercel.app";
  vi.stubEnv("VERCEL", "1");
  vi.stubEnv("VERCEL_URL", host);
  vi.stubEnv("VERCEL_GIT_COMMIT_REF", "preview/binance-live");
  vi.stubEnv("VERCEL_ENV", "preview");
  vi.stubEnv("PULSE_MODE", "live");
  expect(localLive(host)).toBe(true);
  expect(localLive("example.com")).toBe(false);
  expect(localLive("localhost")).toBe(false);
  vi.stubEnv("PULSE_MODE", "demo");
  expect(localLive(host)).toBe(false);
  vi.stubEnv("PULSE_MODE", "live");
  vi.stubEnv("VERCEL_ENV", "production");
  expect(localLive(host)).toBe(false);
  vi.stubEnv("VERCEL_ENV", "preview");
  vi.stubEnv("VERCEL_GIT_COMMIT_REF", "main");
  expect(localLive(host)).toBe(false);
});
