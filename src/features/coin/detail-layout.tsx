import { useId, useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

const wideThreshold = 1056;

export function useDetailLayout(chartOnly: boolean) {
  const id = useId();
  const root = useRef<HTMLElement>(null);
  const tabs = useRef<HTMLDivElement>(null);
  const chart = useRef<HTMLDivElement>(null);
  const book = useRef<HTMLDivElement>(null);
  const [wide, setWide] = useState(false);
  const [selected, select] = useState(0);
  const compact = !chartOnly && !wide;
  // Reserve the book column before the first paint, not one observer frame later.
  useLayoutEffect(() => {
    const node = root.current;
    if (chartOnly || !node) return;
    const style = getComputedStyle(node);
    const padding =
      Number.parseFloat(style.paddingLeft) +
      Number.parseFloat(style.paddingRight);
    setWide(node.clientWidth - padding >= wideThreshold);
  }, [chartOnly]);
  useLayoutEffect(() => {
    const node = root.current;
    if (chartOnly || !node) return;
    const observer = new ResizeObserver(([entry]) => {
      const next = entry.contentRect.width >= wideThreshold;
      if (next && tabs.current?.contains(document.activeElement)) {
        (selected ? book : chart).current?.focus({ preventScroll: true });
      } else if (!next && wide) {
        if (chart.current?.contains(document.activeElement)) select(0);
        if (book.current?.contains(document.activeElement)) select(1);
      }
      setWide(next);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [chartOnly, selected, wide]);
  function panel(index: number) {
    return {
      id: `${id}-panel-${index}`,
      role: compact ? "tabpanel" : undefined,
      "aria-labelledby": compact ? `${id}-tab-${index}` : undefined,
      tabIndex: compact && index === 1 ? 0 : -1,
      hidden: compact && selected !== index,
    };
  }
  const controls = compact && (
    <div
      ref={tabs}
      role="tablist"
      aria-label="Market view"
      className="chart-segments"
    >
      {["Chart", "Order Book"].map((name, index) => (
        <Button
          key={name}
          type="button"
          role="tab"
          className="flex-1"
          id={`${id}-tab-${index}`}
          aria-controls={`${id}-panel-${index}`}
          aria-selected={selected === index}
          tabIndex={selected === index ? 0 : -1}
          onClick={() => select(index)}
          onKeyDown={(event) => {
            if (!["Home", "End", "ArrowLeft", "ArrowRight"].includes(event.key))
              return;
            event.preventDefault();
            const next =
              event.key === "Home" ? 0 : event.key === "End" ? 1 : 1 - index;
            select(next);
            tabs.current
              ?.querySelectorAll("button")
              [next].focus({ preventScroll: true });
          }}
        >
          {name}
        </Button>
      ))}
    </div>
  );
  return { root, chart, book, controls, compact, panel };
}
