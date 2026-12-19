export function localLive(host: string | null) {
  return (
    process.env.PULSE_MODE === "live" &&
    !process.env.VERCEL &&
    /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host ?? "")
  );
}
