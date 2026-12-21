import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { Reading } from "./diagnostic-session";

export type ShellSlots = {
  appearance: ReactNode;
  children: ReactNode;
  available: boolean;
};

type Props = Omit<ShellSlots, "children"> & {
  title: ReactNode;
  children?: ReactNode;
  mode: "demo" | "live" | "test";
  reading?: Reading;
  overview?: boolean;
  ready?: boolean;
};

const link =
  "inline-flex min-h-11 items-center justify-center rounded-lg px-2 font-medium hover:bg-card hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

function SourceSwitch({ demo }: { demo: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border py-2">
      <Button
        type="button"
        className="min-h-11 text-sm"
        aria-describedby="switch-help"
        onClick={() => {
          // biome-ignore lint/suspicious/noDocumentCookie: non-sensitive local mode switch, including WebKit
          document.cookie = demo
            ? "pulse-demo=; Max-Age=0; Path=/; SameSite=Lax"
            : "pulse-demo=1; Path=/; SameSite=Lax";
          location.assign("/");
        }}
      >
        {demo ? "Try Binance" : "Return to demo"}
      </Button>
      <p
        id="switch-help"
        className="min-w-0 flex-1 basis-64 text-sm text-muted-foreground"
      >
        {demo ? "Open live Binance prices" : "Open simulated prices"} on the
        dashboard. Each mode has its own watchlist and alerts.
      </p>
    </div>
  );
}

export function MarketShell({
  appearance,
  available,
  title,
  children,
  mode,
  reading,
  overview,
  ready,
}: Props) {
  const demo = mode === "demo";
  const source = demo
    ? "Demo"
    : mode === "live"
      ? "Live · Binance"
      : "Socket test";
  const connection = reading?.connection ?? "Unavailable";
  const quiet = reading?.freshness === "No recent updates";
  return (
    <>
      <header className="border-b border-border">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2">
          <div className="flex w-full flex-wrap items-center justify-between gap-x-4 sm:w-auto">
            <Link
              tabIndex={0}
              href={overview ? "#overview" : "/"}
              prefetch={false}
              aria-label="Pulse markets"
              className="inline-flex min-h-11 items-center gap-2 rounded-lg text-2xl font-semibold tracking-tight text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <svg
                aria-hidden="true"
                width="32"
                height="32"
                viewBox="0 0 40 40"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinejoin="round"
                strokeLinecap="round"
              >
                <path d="M2 21h9l6-15 7 28 5-13h9" />
              </svg>
              Pulse
            </Link>
            <p
              className={
                connection === "Connected" && !quiet
                  ? "text-sm font-medium text-muted-foreground"
                  : "text-sm font-medium text-caution"
              }
            >
              {source} · {connection}
              {quiet ? " · No recent updates" : ""}
            </p>
          </div>
          {reading && (
            <nav
              aria-label="Market shortcuts"
              className="flex w-full flex-wrap justify-between text-sm sm:w-auto sm:gap-2 md:min-w-64 lg:min-w-0"
            >
              {overview && ready && (
                <a tabIndex={0} className={link} href="#screener">
                  Screener
                </a>
              )}
              {ready && (
                <a tabIndex={0} className={link} href="#alerts-title">
                  Alerts
                </a>
              )}
              <a tabIndex={0} className={link} href="#health">
                Health
              </a>
              {demo && (
                <a tabIndex={0} className={link} href="#controls">
                  Simulator
                </a>
              )}
            </nav>
          )}
          {appearance}
        </div>
        {available && <SourceSwitch demo={demo} />}
      </header>
      <main className="grid min-w-0 grid-cols-1 gap-section py-section">
        {title}
        {children}
      </main>
    </>
  );
}
