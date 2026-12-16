import { headers } from "next/headers";
import { Card } from "@/components/ui/card";
import { readDashboard } from "@/features/feed/dashboard-server";
import { Diagnostics } from "@/features/feed/diagnostics";
import { readTheme } from "./theme";
import { ThemePicker } from "./theme-picker";

export default async function Home() {
  const [theme, snapshot] = await Promise.all([
    readTheme(),
    readDashboard("calm", false, AbortSignal.timeout(2500)),
  ]);
  const intercepted =
    process.env.PULSE_E2E === "1" &&
    (await headers()).get("x-pulse-transport") === "intercepted";
  return (
    <main className="my-auto space-y-6 pb-8">
      <div className="flex items-center gap-3 text-primary">
        <svg
          aria-hidden="true"
          width="40"
          height="40"
          viewBox="0 0 40 40"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinejoin="round"
          strokeLinecap="round"
        >
          <path d="M2 21h9l6-15 7 28 5-13h9" />
        </svg>
        <h1 className="text-4xl font-semibold tracking-tight">Pulse</h1>
      </div>
      <Diagnostics intercepted={intercepted} snapshot={snapshot} />
      <Card>
        <ThemePicker initial={theme} />
      </Card>
    </main>
  );
}
