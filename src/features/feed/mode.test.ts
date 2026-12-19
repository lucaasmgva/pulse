import { afterEach, expect, it, vi } from "vitest";
import { localLive } from "./mode";

afterEach(() => {
  vi.unstubAllEnvs();
});

it("restricts previews to the designated branch and deployment", () => {
  vi.stubEnv("PULSE_REDISTRIBUTION_APPROVED", undefined);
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
  vi.stubEnv("PULSE_REDISTRIBUTION_APPROVED", "true");
  expect(localLive(host)).toBe(false);
});

it("requires both live selection and redistribution clearance in production", () => {
  const host = "pulse-lyart-ten.vercel.app";
  vi.stubEnv("VERCEL", "1");
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("PULSE_MODE", "live");
  vi.stubEnv("PULSE_REDISTRIBUTION_APPROVED", undefined);
  expect(localLive(host)).toBe(false);
  vi.stubEnv("PULSE_REDISTRIBUTION_APPROVED", "false");
  expect(localLive(host)).toBe(false);
  vi.stubEnv("PULSE_REDISTRIBUTION_APPROVED", "true");
  expect(localLive(host)).toBe(true);
  vi.stubEnv("PULSE_MODE", "demo");
  expect(localLive(host)).toBe(false);
  vi.stubEnv("PULSE_MODE", undefined);
  expect(localLive(host)).toBe(false);
});
