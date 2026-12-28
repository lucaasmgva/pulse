// Existing redistribution clearance does not cover depth.
export function localDepth(host: string | null) {
  return (
    !process.env.VERCEL &&
    process.env.PULSE_LOCAL_DEPTH === "true" &&
    localLive(host)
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

export function localLive(host: string | null) {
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
