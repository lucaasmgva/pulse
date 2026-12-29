import type { Metadata } from "next";
import type { ReactNode } from "react";
import { bootstrap } from "@/features/feed/bootstrap";
import { MarketSessionRoot } from "@/features/feed/market-session-root";
import { readTheme } from "./theme";
import { ThemePicker } from "./theme-picker";
import "./globals.css";

export const metadata: Metadata = {
  title: "Pulse | Market overview",
  description: "Explore spot markets, price alerts and feed health.",
  ...(process.env.PULSE_ORIGIN
    ? { metadataBase: new URL(process.env.PULSE_ORIGIN) }
    : {}),
};

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  const theme = await readTheme();
  const { snapshot, intercepted, available, live, depth } = await bootstrap();
  return (
    <html
      lang="en"
      data-theme={theme}
      className="bg-background text-foreground"
    >
      <body className="flex min-h-dvh flex-col bg-mobile px-4 min-[390px]:px-5 md:bg-background md:px-8 rail:pl-[calc(var(--spacing-rail)+2rem)] min-[90rem]:pr-10 min-[90rem]:pl-[calc(var(--spacing-rail)+2.5rem)]">
        <MarketSessionRoot
          depth={depth}
          snapshot={snapshot}
          intercepted={intercepted}
          available={available}
          appearance={<ThemePicker initial={theme} />}
        >
          {children}
        </MarketSessionRoot>
        <footer className="mt-auto space-y-1 border-t border-border py-6 text-center text-sm text-muted-foreground">
          <p>Informational only, not investment advice</p>
          <p>
            Market data structure based on{" "}
            <a
              href="https://developers.binance.com/docs/binance-spot-api-docs"
              className="underline"
              rel="noopener noreferrer"
              target="_blank"
            >
              Binance Spot API
            </a>{" "}
            public contracts.{" "}
            {live
              ? "Binance mode — check connection status for availability."
              : "Simulated data only — no live feed active."}
          </p>
        </footer>
      </body>
    </html>
  );
}
