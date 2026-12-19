import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { bootstrap } from "@/features/feed/bootstrap";
import { Diagnostics } from "@/features/feed/diagnostics";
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
  const { snapshot, intercepted, available, live } = await bootstrap();
  return (
    <html
      lang="en"
      data-theme={theme}
      className="bg-background text-foreground"
    >
      <body className="mx-auto flex min-h-dvh max-w-7xl flex-col px-4 py-8 sm:px-8">
        <main className="my-auto space-y-6 pb-8">
          {children}
          <Diagnostics
            snapshot={snapshot}
            intercepted={intercepted}
            available={available}
          />
          <Card>
            <ThemePicker initial={theme} />
          </Card>
        </main>
        <footer className="space-y-1 text-center text-sm text-muted-foreground">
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
              ? "Binance mode — check feed health for availability."
              : "Simulated data only — no live feed active."}
          </p>
        </footer>
      </body>
    </html>
  );
}
