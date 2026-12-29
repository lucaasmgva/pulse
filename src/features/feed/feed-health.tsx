import { useState } from "react";
import { Card } from "@/components/ui/card";
import type { Reading } from "./diagnostic-session";

const time = new Intl.DateTimeFormat("en-US", {
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
  timeZone: "UTC",
});

export function FeedHealth({
  reading,
  source,
  badge,
}: {
  reading: Reading;
  source: string;
  badge: string;
}) {
  const [expanded, setExpanded] = useState(true);
  const metrics = [
    ["Connection", reading.connection],
    ["Price feed", reading.freshness],
    ["Reconnects", String(reading.reconnects)],
    [
      "Last valid arrival",
      reading.last === null
        ? "Unavailable"
        : `${time.format(reading.last)} UTC`,
    ],
    [
      "Arrival age",
      reading.age === null
        ? "Unavailable"
        : `${(reading.age / 1000).toFixed(1)} s`,
    ],
    ["Source", source],
  ];
  return (
    <Card>
      <section aria-labelledby="health">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="health"
            tabIndex={-1}
            className="text-2xl font-semibold tracking-tight"
          >
            Feed health
          </h2>
          <span className="rounded-lg bg-primary px-3 py-1 text-sm font-semibold text-primary-foreground">
            {badge}
          </span>
        </div>
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls="feed-metrics"
          onClick={() => setExpanded(!expanded)}
          className="min-h-11 rounded-lg text-sm font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Feed metrics <span aria-hidden="true">{expanded ? "−" : "+"}</span>
        </button>
        <dl
          id="feed-metrics"
          hidden={!expanded}
          className="grid gap-x-5 gap-y-4 sm:grid-cols-3"
        >
          {metrics.map(([label, value]) => (
            <div key={label} className="border-t border-border pt-3">
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="mt-1 font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </Card>
  );
}
