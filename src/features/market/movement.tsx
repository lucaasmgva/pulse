import { change } from "./series";

const badges = {
  up: ["▲", "bg-gain-soft text-gain"],
  down: ["▼", "bg-loss-soft text-loss"],
  flat: ["—", "bg-selection text-foreground"],
};

export function Movement({ open, close }: { open: number; close: number }) {
  const move = change(open, close);
  return (
    <p className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
      {move ? (
        <strong
          className={`rounded-full px-2 py-1 text-sm ${badges[move.direction][1]}`}
        >
          <span aria-hidden="true">{badges[move.direction][0]} </span>
          {move.label}
        </strong>
      ) : (
        "Unavailable"
      )}
      Rolling 24h
    </p>
  );
}
