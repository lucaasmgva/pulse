export function localLive(host: string | null) {
  if (process.env.VERCEL) {
    return (
      process.env.VERCEL_ENV === "preview" &&
      process.env.VERCEL_GIT_COMMIT_REF === "preview/binance-live" &&
      process.env.PULSE_MODE === "live" &&
      host === process.env.VERCEL_URL &&
      host?.endsWith(".vercel.app") === true
    );
  }
  return (
    process.env.PULSE_MODE === "live" &&
    /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host ?? "")
  );
}
