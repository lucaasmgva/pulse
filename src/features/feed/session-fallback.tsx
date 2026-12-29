"use client";

import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";

export function SessionFallback({ reset }: { reset: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  return (
    <section className="space-y-4 py-8">
      <h2 ref={heading} tabIndex={-1} className="text-xl font-semibold">
        Display error
      </h2>
      <p className="text-muted-foreground">
        A screen component failed to render. The feed session is preserved.
      </p>
      <Button type="button" onClick={reset}>
        Try again
      </Button>
    </section>
  );
}
