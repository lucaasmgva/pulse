"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

const themes = { light: "Light", dark: "Dark", system: "System" };
type Theme = keyof typeof themes;

export function ThemePicker({ initial }: { initial: Theme }) {
  const [selected, setSelected] = useState(initial);
  const [temporary, setTemporary] = useState(false);
  function setCookieFallback(theme: Theme) {
    // biome-ignore lint/suspicious/noDocumentCookie: intentional fallback for browsers without Cookie Store API (Safari/WebKit)
    document.cookie = `pulse-theme=${theme};path=/;max-age=31536000;samesite=lax`;
  }
  async function choose(theme: Theme) {
    document.documentElement.dataset.theme = theme;
    setSelected(theme);
    try {
      if ("cookieStore" in window) {
        await window.cookieStore.set({
          name: "pulse-theme",
          value: theme,
          path: "/",
          sameSite: "lax",
          expires: Date.now() + 31536000000,
        });
      } else {
        setCookieFallback(theme);
      }
      setTemporary(false);
    } catch {
      try {
        setCookieFallback(theme);
        setTemporary(false);
      } catch {
        setTemporary(true);
      }
    }
  }
  return (
    <fieldset
      className="w-full min-w-0 sm:w-auto"
      aria-describedby="theme-help"
    >
      <legend className="sr-only">Appearance</legend>
      <p id="theme-help" className="sr-only">
        System follows your device settings.
      </p>
      <div className="grid grid-cols-3 gap-1 rounded-lg bg-card p-1">
        {(["light", "dark", "system"] as const).map((theme) => (
          <Button
            type="button"
            key={theme}
            className="min-h-11 gap-1 border-transparent px-2 text-sm aria-pressed:border-primary aria-[pressed=false]:bg-card"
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
