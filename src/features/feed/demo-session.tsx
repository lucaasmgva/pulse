import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { AlertPanel } from "../alerts/panel";
import { alertPreferences } from "../alerts/preferences";
import { pairFor } from "../coin/candles";
import { Detail, InitialDetail } from "../coin/detail";
import { Board } from "../market/dashboard";
import { Screener } from "../market/screener";
import { readCatalog } from "./contracts";
import { demoData } from "./dashboard-data";
import { profiles } from "./demo";
import { initial, type Profile, startDemo } from "./diagnostic-session";
import { FeedHealth } from "./feed-health";
import { MarketShell, type SessionProps } from "./market-shell";

const count = new Intl.NumberFormat("en-US");

export function DemoSession({ snapshot, shell }: SessionProps) {
  const [preferences] = useState(() => {
    const catalog = readCatalog({ symbols: demoData("burst", false).catalog });
    if (!catalog) throw Error("Invalid demo alert catalog");
    return alertPreferences("demo", catalog);
  });
  useEffect(() => {
    void preferences.restore();
  }, [preferences]);
  const path = usePathname();
  const pair = path.startsWith("/coin/") ? pairFor(path.slice(6)) : null;
  const [reading, setReading] = useState(initial);
  const [profile, setProfile] = useState<Profile>("calm");
  const [seed, setSeed] = useState(42);
  const [silent, setSilent] = useState(false);
  const [active, setActive] = useState<ReturnType<typeof startDemo> | null>(
    null,
  );
  useEffect(() => {
    const current = startDemo(profile, seed, setReading, preferences);
    current.hydrate(profile === "calm" ? snapshot : demoData(profile, false));
    setActive(current);
    return () => {
      current.dispose();
    };
  }, [profile, seed, snapshot, preferences]);
  const down = reading.connection === "Disconnected";
  const market = path === "/" || !!pair;
  return (
    <MarketShell
      mode="demo"
      appearance={shell.appearance}
      available={shell.available}
      title={pair ? null : shell.children}
      reading={market ? reading : undefined}
      overview={path === "/"}
      ready={!!active}
    >
      {market && (
        <>
          {pair ? (
            active ? (
              <Detail
                title={shell.children}
                key={`${pair.symbol}-${active.seed}-${active.profile}`}
                symbol={pair.symbol}
                session={active}
                disconnected={down}
                paused={!!reading.paused}
                generation={reading.epoch ?? 0}
              />
            ) : (
              <InitialDetail
                title={shell.children}
                snapshot={snapshot}
                symbol={pair.symbol}
              />
            )
          ) : (
            <Board snapshot={snapshot} session={active} reading={reading} />
          )}
          <div className={pair ? "contents" : "market-workspace"}>
            {!pair &&
              (active ? (
                <Screener key={`${profile}-${seed}`} session={active} />
              ) : (
                <p>Loading market screener…</p>
              ))}
            <div className="market-tools grid min-w-0 grid-cols-1 items-start gap-section xl:grid-cols-2">
              <div className="grid min-w-0 gap-section">
                <FeedHealth
                  badge="Demo"
                  reading={reading}
                  source="Local simulator"
                />
                <Card>
                  <section aria-labelledby="controls" className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2
                        id="controls"
                        tabIndex={-1}
                        className="text-xl font-semibold"
                      >
                        Demo controls
                      </h2>
                      <span className="text-sm text-muted-foreground">
                        Seed {seed}
                      </span>
                    </div>
                    <p className="text-muted-foreground">
                      Simulated prices only. Changing the profile or seed
                      restarts the session.
                    </p>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      {(["calm", "burst"] as const).map((key) => (
                        <Button
                          type="button"
                          key={key}
                          disabled={!active}
                          aria-pressed={profile === key}
                          onClick={() => {
                            if (key !== profile) {
                              setSilent(false);
                              setProfile(key);
                            }
                          }}
                        >
                          {profile === key && <span aria-hidden="true">✓</span>}
                          {key === "calm" ? "Calm" : "Burst"}
                        </Button>
                      ))}
                      <Button
                        className="col-span-2 sm:col-span-1"
                        type="button"
                        onClick={() => {
                          setSilent(false);
                          setSeed((value) => (value + 1) >>> 0);
                        }}
                      >
                        Next seed
                      </Button>
                    </div>
                    <details className="space-y-4 rounded-lg border border-border p-3">
                      <summary className="min-h-11 cursor-pointer list-none font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
                        Advanced simulation controls
                      </summary>
                      <p className="text-sm text-muted-foreground">
                        {profiles[profile].symbols} pairs ·{" "}
                        {profile === "calm"
                          ? "5 items per second"
                          : "1,000 items every 2 seconds"}{" "}
                        (target)
                      </p>
                      <div className="grid gap-3 sm:grid-cols-3">
                        <Button
                          type="button"
                          onClick={() => {
                            active?.disconnect();
                            setSilent(false);
                          }}
                        >
                          {down ? "Reconnect" : "Disconnect"}
                        </Button>
                        <Button
                          type="button"
                          disabled={down}
                          onClick={() => {
                            active?.silence();
                            setSilent((v) => !v);
                          }}
                        >
                          {silent ? "Resume feed" : "Simulate silence"}
                        </Button>
                        <Button
                          type="button"
                          disabled={down || silent}
                          onClick={() => active?.malformed()}
                        >
                          Send invalid data
                        </Button>
                      </div>
                      <p className="text-sm font-medium">
                        Accepted items: {count.format(reading.accepted)} ·
                        Invalid messages: {reading.invalid}
                      </p>
                    </details>
                  </section>
                </Card>
              </div>
              {active && (
                <AlertPanel
                  preferences={preferences}
                  mode="demo"
                  catalog={active.catalog}
                  rule={active.rule}
                  crossing={active.crossing}
                  paused={down || silent}
                />
              )}
            </div>
          </div>
        </>
      )}
    </MarketShell>
  );
}
