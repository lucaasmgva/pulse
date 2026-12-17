import { z } from "../../lib/validation";
import type { Origin } from "./contracts";
import type { createMarket } from "./market";

const schema = z.object({
  source: z.enum(["demo", "binance"]),
  ageMs: z.number().nonnegative(),
  text: z.string().max(4000000),
});
export function reconciliation(
  market: ReturnType<typeof createMarket>,
  now: () => number,
  read: (signal: AbortSignal) => Promise<Response>,
) {
  let pending: Promise<string[]> | undefined;
  let controller: AbortController | undefined;
  function cancel() {
    controller?.abort();
    pending = undefined;
  }
  function activate(origin: Origin) {
    if (pending) return pending;
    const task = new AbortController();
    controller = task;
    const apply = market.beginSnapshot();
    async function run() {
      for (let i = 0; i < 2 && !task.signal.aborted; i++) {
        const start = now();
        const timeout = setTimeout(() => task.abort(), 2500);
        try {
          const response = await read(task.signal);
          if (response.status === 429 || response.status === 418) return [];
          if (!response.ok) throw new Error("Snapshot unavailable");
          const body = schema.safeParse(await response.json());
          const at = now();
          if (
            task.signal.aborted ||
            !body.success ||
            body.data.source !== origin.source ||
            Number(response.headers.get("Age") ?? "0") !== 0
          )
            return [];
          return apply(
            {
              ...origin,
              text: body.data.text,
              receivedMs: at,
              channel: { type: "snapshot" },
            },
            body.data.ageMs + at - start,
          );
        } catch {
          if (i === 0 && !task.signal.aborted)
            await new Promise<void>((resolve) => {
              const id = setTimeout(resolve, 300);
              task.signal.addEventListener(
                "abort",
                () => {
                  clearTimeout(id);
                  resolve();
                },
                { once: true },
              );
            });
        } finally {
          clearTimeout(timeout);
        }
      }
      return [];
    }
    pending = run().finally(() => {
      if (controller === task) pending = undefined;
    });
    return pending;
  }
  return { activate, cancel };
}
