const tones = ["teal", "amber", "pink", "violet", "blue"] as const;

export function assetTone(base: string) {
  if (/^DEMO\d+$/.test(base))
    return tones[Number(base.slice(4)) % tones.length];
  switch (base) {
    case "BTC":
      return "amber";
    case "ETH":
      return "violet";
    case "SOL":
      return "pink";
    case "ADA":
      return "blue";
    default: {
      let index = 0;
      for (const char of base)
        index = (index * 7 + char.charCodeAt(0)) % tones.length;
      return tones[index];
    }
  }
}

export function Monogram({ base }: { base: string }) {
  return (
    <span
      aria-hidden="true"
      className="asset-mark grid size-10 shrink-0 place-items-center rounded-lg text-sm font-bold"
    >
      {/^DEMO\d+$/.test(base)
        ? base.slice(4)
        : Array.from(base).slice(0, 2).join("")}
    </span>
  );
}

// Split the final en-US display string, never the underlying market value.
export function QuoteDigits({ formatted }: { formatted: string }) {
  const dot = formatted.indexOf(".");
  if (dot < 0) return formatted;
  return (
    <data value={formatted.replaceAll(",", "")}>
      {formatted.slice(0, dot)}
      <span className="text-[0.8em] font-semibold text-muted-foreground">
        {formatted.slice(dot)}
      </span>
    </data>
  );
}
