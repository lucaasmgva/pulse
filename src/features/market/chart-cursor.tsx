import { type PointerEvent, useEffect, useRef, useState } from "react";

export function ChartHint({
  left,
  top,
  price,
  caption,
}: {
  left: number;
  top: number;
  price: string;
  caption?: string;
}) {
  const x = `${left * 100}%`;
  return (
    <span className="pointer-events-none absolute inset-0 text-(--asset)">
      <span
        className="absolute inset-y-0 border-l border-dashed"
        style={{ left: x }}
      />
      <span
        className="absolute size-2.5 -translate-1/2 rounded-full border-2 border-card bg-current"
        style={{ left: x, top: `${top * 100}%` }}
      />
      <span
        role="tooltip"
        className={`absolute max-w-full w-max rounded-lg border border-(--asset) bg-card px-2 py-1 text-center text-xs text-foreground shadow-sm wrap-anywhere ${caption ? "candle-hint" : ""} ${top < 0.5 ? "bottom-0" : "top-0"}`}
        style={{ left: x, transform: `translateX(-${x})` }}
      >
        {caption && (
          <span className="block text-muted-foreground">{caption}</span>
        )}
        <strong className="whitespace-pre-line">{price}</strong>
      </span>
    </span>
  );
}

export function ChartCursor({
  label,
  count,
  nearest,
  openings,
  describe,
  children,
}: {
  label: string;
  count: number;
  nearest: (fraction: number) => number;
  openings?: readonly number[];
  describe: (index: number) => string;
  children: (index: number) => React.ReactNode;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  function select(position: number) {
    setSelected(openings?.[position] ?? position);
  }
  const control = useRef<HTMLSpanElement>(null);
  const keyboard = useRef(false);
  const last = count - 1;
  // Anchor history to UTC, not a shifting array slot. Clamp expired rows.
  const index =
    selected === null
      ? last
      : openings
        ? Math.max(0, openings.indexOf(selected))
        : Math.min(last, selected);
  const active = selected !== null;
  useEffect(() => {
    if (!active) return;
    function dismiss(event: KeyboardEvent) {
      if (event.key === "Escape") setSelected(null);
    }
    function outside(event: globalThis.PointerEvent) {
      if (event.target !== control.current) setSelected(null);
    }
    document.addEventListener("keydown", dismiss);
    document.addEventListener("pointerdown", outside);
    return () => {
      document.removeEventListener("keydown", dismiss);
      document.removeEventListener("pointerdown", outside);
    };
  }, [active]);
  function point(event: PointerEvent<HTMLSpanElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    if (box.width) select(nearest((event.clientX - box.left) / box.width));
  }
  if (!count) return null;
  return (
    <>
      <span
        ref={control}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={1}
        aria-valuemax={count}
        aria-valuenow={index + 1}
        aria-valuetext={describe(index)}
        className="absolute inset-0 cursor-crosshair touch-pan-y touch-pinch-zoom select-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
        onFocus={() => {
          if (!active) select(last);
        }}
        onBlur={() => {
          keyboard.current = false;
          setSelected(null);
        }}
        onKeyDown={(event) => {
          const keys: Record<string, number> = {
            ArrowLeft: index - 1,
            ArrowDown: index - 1,
            ArrowRight: index + 1,
            ArrowUp: index + 1,
            Home: 0,
            End: last,
          };
          if (!Object.hasOwn(keys, event.key)) return;
          keyboard.current = !!openings;
          event.preventDefault();
          select(Math.max(0, Math.min(last, keys[event.key])));
        }}
        onPointerDown={(event) => {
          keyboard.current = false;
          event.currentTarget.focus({ preventScroll: true });
          point(event);
        }}
        onPointerMove={(event) => {
          // Layout changes can put a stationary mouse over the focused chart.
          if (keyboard.current && !event.movementX && !event.movementY) return;
          keyboard.current = false;
          point(event);
        }}
        onPointerCancel={() => setSelected(null)}
        onPointerLeave={(event) => {
          if (!keyboard.current && event.pointerType !== "touch")
            setSelected(null);
        }}
      />
      {active && children(index)}
    </>
  );
}
