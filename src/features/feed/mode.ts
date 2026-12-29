export function depthEnabled(host: string | null) {
  if (!liveEnabled(host)) return false;
  if (!process.env.VERCEL) return process.env.PULSE_LOCAL_DEPTH === "true";
  // Quote clearance alone never grants depth. Keep previews chart-only.
  return (
    process.env.VERCEL === "1" &&
    process.env.VERCEL_ENV === "production" &&
    process.env.PULSE_DEPTH_REDISTRIBUTION_APPROVED === "true" &&
    process.env.PULSE_PUBLIC_DEPTH === "true"
  );
}

export function interceptedTransport(headers: Pick<Headers, "get">) {
  return (
    !process.env.VERCEL &&
    process.env.PULSE_E2E === "1" &&
    process.env.PULSE_MODE === "demo" &&
    headers.get("host") === "127.0.0.1:31725" &&
    headers.get("x-pulse-transport") === "intercepted"
  );
}

export function liveEnabled(host: string | null) {
  if (process.env.PULSE_MODE !== "live") return false;
  if (process.env.VERCEL) {
    if (process.env.VERCEL_ENV === "production") {
      return process.env.PULSE_REDISTRIBUTION_APPROVED === "true";
    }
    return (
      process.env.VERCEL_ENV === "preview" &&
      process.env.VERCEL_GIT_COMMIT_REF === "preview/binance-live" &&
      host === process.env.VERCEL_URL &&
      host?.endsWith(".vercel.app") === true
    );
  }
  return /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host ?? "");
}
