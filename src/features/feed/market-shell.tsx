import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  type ReactNode,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { ErrorBoundary } from "@/components/error-boundary";
import { Button } from "@/components/ui/button";
import type { Dashboard } from "./dashboard-data";
import type { Reading } from "./diagnostic-session";
import { ScreenFallback } from "./session-fallback";

export type ShellSlots = {
  appearance: ReactNode;
  children: ReactNode;
  available: boolean;
};

export type SessionProps = { snapshot: Dashboard; shell: ShellSlots };

type Props = Omit<ShellSlots, "children"> & {
  title: ReactNode;
  children?: ReactNode;
  mode: "demo" | "live" | "test";
  reading?: Reading;
  overview?: boolean;
  ready?: boolean;
};

const shortcuts = [
  ["overview", "Market overview", "M3 3v18h18M6 15l5-6 4 3 6-8"],
  ["screener", "Screener", "M4 19V9m6 10V4m6 15v-7m5 7H2"],
  ["alerts-title", "Alerts", "M5 16V9a7 7 0 0 1 14 0v7l2 2H3zm5 5h4"],
  ["health", "Health", "M2 12h5l3-8 4 16 3-8h5"],
  [
    "controls",
    "Simulator",
    "M3 7h4m4 0h10M3 17h10m4 0h4M7 4h4v6H7zm6 10h4v6h-4z",
  ],
];

function onFragmentChange(update: () => void) {
  window.addEventListener("hashchange", update);
  window.addEventListener("popstate", update);
  return () => {
    window.removeEventListener("hashchange", update);
    window.removeEventListener("popstate", update);
  };
}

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
        {demo ? "Try Binance" : "Try demo"}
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
  const path = usePathname();
  const [search, setSearch] = useState("");
  const previousOverview = useRef(overview);
  const rowOrigin = useRef<string | null>(null);
  useEffect(() => {
    const returning = previousOverview.current === false && overview;
    previousOverview.current = overview;
    if (!returning) return;
    const href = rowOrigin.current;
    rowOrigin.current = null;
    if (document.activeElement !== document.body) return;
    if (location.hash && location.hash !== "#overview") return;
    if (!href || location.hash) {
      document.getElementById("overview")?.focus();
      return;
    }
    // Let the virtual table measure its viewport before looking up the row.
    const frame = requestAnimationFrame(() => {
      if (document.activeElement !== document.body || location.hash) return;
      const row = document.querySelector<HTMLAnchorElement>(
        `main tbody a[href="${CSS.escape(href)}"]`,
      );
      const search = document.querySelector<HTMLInputElement>(
        'main input[type="search"]',
      );
      (row ?? search)?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [overview]);
  const fragment = useSyncExternalStore(
    onFragmentChange,
    () => location.hash,
    () => "",
  );
  const destinations = shortcuts.filter(([id]) => {
    if (id === "overview") return mode !== "test";
    if (id === "screener") return overview && ready;
    if (id === "alerts-title") return ready;
    return id !== "controls" || demo;
  });
  const source = demo
    ? "Demo"
    : mode === "live"
      ? "Live · Binance"
      : "Socket test";
  const connection = reading?.connection ?? "Unavailable";
  const quiet = reading?.freshness === "No recent updates";
  return (
    <>
      <header className="border-b border-border py-3">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div className="market-rail">
            <Link
              tabIndex={0}
              href={overview ? "#overview" : "/"}
              prefetch={false}
              aria-label="Pulse markets"
              className="market-brand inline-flex min-h-11 items-center gap-2 rounded-lg text-2xl font-bold tracking-tight text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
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
            {reading && (
              <nav
                aria-label="Market shortcuts"
                className="market-links"
                data-dock={mode !== "test" || !!overview}
              >
                {destinations.map(([id, name, path]) => {
                  const home = id === "overview";
                  const crossRoute = home && !overview;
                  const Shortcut = crossRoute ? Link : "a";
                  return (
                    <Shortcut
                      key={id}
                      aria-label={name}
                      {...(crossRoute ? { prefetch: false } : {})}
                      tabIndex={0}
                      href={crossRoute ? `/${search}#overview` : `#${id}`}
                      aria-current={
                        (
                          home
                            ? overview &&
                              (!fragment || fragment === "#overview")
                            : fragment === `#${id}`
                        )
                          ? "location"
                          : undefined
                      }
                      className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-lg font-medium hover:bg-selection hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-[current=location]:bg-selection aria-[current=location]:font-semibold aria-[current=location]:text-primary"
                    >
                      <svg
                        aria-hidden="true"
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d={path} />
                      </svg>
                      {home ? (
                        <span>
                          <span className="market-prefix">Market </span>overview
                        </span>
                      ) : (
                        name
                      )}
                    </Shortcut>
                  );
                })}
              </nav>
            )}
          </div>
          <p
            className={`max-sm:flex-[1_1_9rem] max-sm:text-end ${
              connection === "Connected" && !quiet
                ? "text-sm font-medium text-muted-foreground"
                : "text-sm font-medium text-caution"
            }`}
          >
            {source} · {connection}
            {quiet ? " · No recent updates" : ""}
          </p>
          {appearance}
        </div>
        {available && <SourceSwitch demo={demo} />}
      </header>
      <main
        onClickCapture={(event) => {
          if (!overview || !(event.target instanceof Element)) return;
          const link = event.target.closest('a[href^="/coin/"]');
          if (!link) return;
          rowOrigin.current = link.closest("tbody")
            ? link.getAttribute("href")
            : null;
          setSearch(location.search);
        }}
        className="@container grid min-w-0 grid-cols-1 gap-section py-section"
      >
        {title}
        <ErrorBoundary resetKey={path} fallback={ScreenFallback}>
          {children}
        </ErrorBoundary>
      </main>
    </>
  );
}
