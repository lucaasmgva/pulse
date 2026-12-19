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
