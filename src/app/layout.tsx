import type { Metadata } from "next";
import type { ReactNode } from "react";
import { readTheme } from "./theme";
import "./globals.css";

export const metadata: Metadata = {
  title: "Pulse | Market overview",
  description: "Explore a simulated market feed and test its recovery.",
};

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  const theme = await readTheme();
  return (
    <html
      lang="en"
      data-theme={theme}
      className="bg-background text-foreground"
    >
      <body className="mx-auto flex min-h-dvh max-w-7xl flex-col px-4 py-8 sm:px-8">
        {children}
        <footer className="text-center text-sm text-muted-foreground">
          Informational only, not investment advice
        </footer>
      </body>
    </html>
  );
}
