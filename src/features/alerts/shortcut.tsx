import {
  createContext,
  type ReactNode,
  type RefObject,
  useContext,
  useRef,
} from "react";

type Start = (symbol: string) => void;
export const AlertTarget = createContext<RefObject<Start | null> | null>(null);

export function AlertShortcuts({ children }: { children: ReactNode }) {
  const target = useRef<Start | null>(null);
  return <AlertTarget value={target}>{children}</AlertTarget>;
}

export function AlertShortcut({ symbol }: { symbol: string }) {
  const target = useContext(AlertTarget);
  return (
    <button
      type="button"
      aria-controls="alert-settings"
      aria-label={`Set alert for ${symbol}`}
      className="min-h-11 rounded-lg px-2 text-sm font-medium text-primary underline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      onClick={() => target?.current?.(symbol)}
    >
      Set alert
    </button>
  );
}
