import { afterEach, expect, it, vi } from "vitest";
import { depthEnabled, interceptedTransport, liveEnabled } from "./mode";

it("keeps local depth opt-in on loopback and ignores it on Vercel", () => {
  vi.stubEnv("PULSE_PUBLIC_DEPTH", undefined);
  vi.stubEnv("PULSE_DEPTH_REDISTRIBUTION_APPROVED", undefined);
  vi.stubEnv("VERCEL", undefined);
  vi.stubEnv("PULSE_MODE", "live");
  vi.stubEnv("PULSE_LOCAL_DEPTH", undefined);
  expect(depthEnabled("localhost")).toBe(false);
  vi.stubEnv("PULSE_LOCAL_DEPTH", "true");
  expect(depthEnabled("127.0.0.1:31727")).toBe(true);
  expect(depthEnabled("localhost.example.org")).toBe(false);
  vi.stubEnv("PULSE_MODE", "demo");
  expect(depthEnabled("localhost")).toBe(false);
  vi.stubEnv("PULSE_MODE", "live");
  vi.stubEnv("VERCEL", "1");
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("PULSE_REDISTRIBUTION_APPROVED", "true");
  expect(depthEnabled("localhost")).toBe(false);
  expect(depthEnabled("pulse.vercel.app")).toBe(false);
});

it("requires live mode, both approvals and an explicit production release", () => {
  const host = "pulse-test.vercel.app";
  vi.stubEnv("VERCEL", "1");
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("PULSE_MODE", "live");
  vi.stubEnv("PULSE_LOCAL_DEPTH", "false");
  const gates = [
    "PULSE_REDISTRIBUTION_APPROVED",
    "PULSE_DEPTH_REDISTRIBUTION_APPROVED",
    "PULSE_PUBLIC_DEPTH",
  ];
  for (const key of gates) vi.stubEnv(key, "true");
  expect(depthEnabled(host)).toBe(true);
  for (const key of gates) {
    for (const value of [undefined, "false", "1", "TRUE", "true "]) {
      vi.stubEnv(key, value);
      expect(depthEnabled(host)).toBe(false);
    }
    vi.stubEnv(key, "true");
  }
  vi.stubEnv("PULSE_MODE", "demo");
  expect(depthEnabled(host)).toBe(false);
  vi.stubEnv("PULSE_MODE", "live");
  vi.stubEnv("VERCEL_ENV", "preview");
  vi.stubEnv("VERCEL_URL", host);
  vi.stubEnv("VERCEL_GIT_COMMIT_REF", "preview/binance-live");
  expect(liveEnabled(host)).toBe(true);
  expect(depthEnabled(host)).toBe(false);
  vi.stubEnv("VERCEL", undefined);
  expect(depthEnabled("localhost")).toBe(false);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

it("only enables intercepted sockets on the designated local demo runner", () => {
  vi.stubEnv("VERCEL", undefined);
  vi.stubEnv("PULSE_MODE", "demo");
  vi.stubEnv("PULSE_E2E", "1");
  const headers = new Headers({ host: "127.0.0.1:31725" });
  expect(interceptedTransport(headers)).toBe(false);
  headers.set("x-pulse-transport", "intercepted");
  expect(interceptedTransport(headers)).toBe(true);
  headers.set("host", "example.org");
  expect(interceptedTransport(headers)).toBe(false);
  headers.set("host", "127.0.0.1:31725");
  vi.stubEnv("VERCEL", "1");
  expect(interceptedTransport(headers)).toBe(false);
  vi.stubEnv("VERCEL", undefined);
  vi.stubEnv("PULSE_MODE", "live");
  expect(interceptedTransport(headers)).toBe(false);
  vi.stubEnv("PULSE_MODE", "demo");
  vi.stubEnv("PULSE_E2E", undefined);
  expect(interceptedTransport(headers)).toBe(false);
});

it("limits non-hosted live mode to explicit loopback hosts", () => {
  vi.stubEnv("VERCEL", undefined);
  vi.stubEnv("PULSE_MODE", "live");
  for (const host of ["localhost", "127.0.0.1:31725", "[::1]:3000"]) {
    expect(liveEnabled(host)).toBe(true);
  }
  for (const host of [
    null,
    "localhost.example",
    "127.0.0.1.example",
    "example.org",
  ]) {
    expect(liveEnabled(host)).toBe(false);
  }
  vi.stubEnv("PULSE_MODE", undefined);
  expect(liveEnabled("localhost")).toBe(false);
});

it("rejects malformed approvals and unknown hosted environments", () => {
  vi.stubEnv("VERCEL", "1");
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("PULSE_MODE", "live");
  for (const value of ["", "1", "TRUE", "true "]) {
    vi.stubEnv("PULSE_REDISTRIBUTION_APPROVED", value);
    expect(liveEnabled("example.org")).toBe(false);
  }
  vi.stubEnv("PULSE_REDISTRIBUTION_APPROVED", "true");
  for (const env of [undefined, "development", "preview"]) {
    vi.stubEnv("VERCEL_ENV", env);
    vi.stubEnv("VERCEL_GIT_COMMIT_REF", "preview/binance-live");
    vi.stubEnv("VERCEL_URL", "example.org");
    expect(liveEnabled("example.org")).toBe(false);
  }
});

it("restricts previews to the designated branch and deployment", () => {
  vi.stubEnv("PULSE_REDISTRIBUTION_APPROVED", undefined);
  const host = "pulse-test.vercel.app";
  vi.stubEnv("VERCEL", "1");
  vi.stubEnv("VERCEL_URL", host);
  vi.stubEnv("VERCEL_GIT_COMMIT_REF", "preview/binance-live");
  vi.stubEnv("VERCEL_ENV", "preview");
  vi.stubEnv("PULSE_MODE", "live");
  expect(liveEnabled(host)).toBe(true);
  expect(liveEnabled("example.com")).toBe(false);
  expect(liveEnabled("localhost")).toBe(false);
  vi.stubEnv("PULSE_MODE", "demo");
  expect(liveEnabled(host)).toBe(false);
  vi.stubEnv("PULSE_MODE", "live");
  vi.stubEnv("VERCEL_ENV", "production");
  expect(liveEnabled(host)).toBe(false);
  vi.stubEnv("VERCEL_ENV", "preview");
  vi.stubEnv("VERCEL_GIT_COMMIT_REF", "main");
  vi.stubEnv("PULSE_REDISTRIBUTION_APPROVED", "true");
  expect(liveEnabled(host)).toBe(false);
});

it("requires both live selection and redistribution clearance in production", () => {
  const host = "pulse-lyart-ten.vercel.app";
  vi.stubEnv("VERCEL", "1");
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("PULSE_MODE", "live");
  vi.stubEnv("PULSE_REDISTRIBUTION_APPROVED", undefined);
  expect(liveEnabled(host)).toBe(false);
  vi.stubEnv("PULSE_REDISTRIBUTION_APPROVED", "false");
  expect(liveEnabled(host)).toBe(false);
  vi.stubEnv("PULSE_REDISTRIBUTION_APPROVED", "true");
  expect(liveEnabled(host)).toBe(true);
  vi.stubEnv("PULSE_MODE", "demo");
  expect(liveEnabled(host)).toBe(false);
  vi.stubEnv("PULSE_MODE", undefined);
  expect(liveEnabled(host)).toBe(false);
});
