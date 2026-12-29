const key = "pulse:live:rest-until";
let until = 0;

export class HistoryFailure extends Error {
  constructor(
    readonly reason:
      | "Network unavailable"
      | "Request timed out"
      | "Service unavailable"
      | "Requests paused",
  ) {
    super(reason);
  }
}

// Only a deadline is shared. Board and detail data never share a cache.
export function restDeadline() {
  try {
    const saved = Number(localStorage.getItem(key));
    if (Number.isSafeInteger(saved)) until = Math.max(until, saved);
  } catch {
    // Storage unavailable: still enforce the longest wait in this document.
  }
  return until;
}

export function waitMs(status: number, header: string | null, now: number) {
  const value = header?.trim();
  if (value && /^\d+$/.test(value)) {
    return Math.min(Number.MAX_SAFE_INTEGER - now, Number(value) * 1000);
  }
  if (value?.endsWith("GMT")) {
    const end = Date.parse(value);
    if (end > now) return end - now;
  }
  if (status === 418) return 3 * 86400000;
  return status === 429 ? 120000 : 0;
}

export function respectLimit(response: Response) {
  const { status } = response;
  if (status !== 429 && status !== 418 && status < 500) return;
  const now = Date.now();
  const delay = waitMs(status, response.headers.get("Retry-After"), now);
  if (!delay || now + delay <= restDeadline()) return;
  until = now + delay;
  try {
    localStorage.setItem(key, String(until));
  } catch {
    // In-memory deadline still applies.
  }
  window.dispatchEvent(new Event(key));
}

// One wake-up for the mounted board or detail. Never dispatch a request here.
export function watchAccess(notify: (reason: string) => void) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  function update() {
    clearTimeout(timer);
    const remaining = restDeadline() - Date.now();
    if (remaining > 0)
      timer = setTimeout(update, Math.min(remaining, 2147483647));
    notify(
      !navigator.onLine ? "Offline" : remaining > 0 ? "Requests paused" : "",
    );
  }
  const events = [key, "storage", "offline", "online", "pageshow"];
  for (const event of events) window.addEventListener(event, update);
  update();
  return () => {
    clearTimeout(timer);
    for (const event of events) window.removeEventListener(event, update);
  };
}
