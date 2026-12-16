"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

const themes = { light: "Light", dark: "Dark", system: "System" };
type Theme = keyof typeof themes;

export function ThemePicker({ initial }: { initial: Theme }) {
  const [selected, setSelected] = useState(initial);
  const [temporary, setTemporary] = useState(false);
  async function choose(theme: Theme) {
    document.documentElement.dataset.theme = theme;
    setSelected(theme);
    try {
      await window.cookieStore.set({
        name: "pulse-theme",
        value: theme,
        path: "/",
        sameSite: "lax",
        expires: Date.now() + 31536000000,
      });
      setTemporary(false);
    } catch {
      setTemporary(true);
    }
  }
  return (
    <fieldset className="min-w-0">
      <legend className="text-xl font-semibold">Appearance</legend>
      <p className="mt-1 mb-5 text-muted-foreground">
        System follows your device settings.
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        {(["light", "dark", "system"] as const).map((theme) => (
          <Button
            type="button"
            key={theme}
            aria-pressed={selected === theme}
            onClick={() => choose(theme)}
          >
            <span
              aria-hidden="true"
              className={selected === theme ? "" : "invisible"}
            >
              ✓
            </span>
            {themes[theme]}
          </Button>
        ))}
      </div>
      {temporary && (
        <p role="status">
          Your browser could not save this choice. It applies until reload.
        </p>
      )}
    </fieldset>
  );
}
