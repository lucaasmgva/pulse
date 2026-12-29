"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";

type Props = { reset: () => void };

export function SessionFallback({ reset }: Props) {
  return <Fallback reset={reset} interrupted />;
}

export function ScreenFallback({ reset }: Props) {
  return <Fallback reset={reset} interrupted={false} />;
}

function Fallback({ reset, interrupted }: Props & { interrupted: boolean }) {
  const path = usePathname();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  return (
    <section className="space-y-4 py-8">
      <h2 ref={heading} tabIndex={-1} className="text-xl font-semibold">
        {interrupted ? "Session error" : "Display error"}
      </h2>
      <p className="text-muted-foreground">
        {interrupted
          ? "The feed session was interrupted. Try again to restart it."
          : "A screen component failed to render. The feed session is preserved."}
      </p>
      <Button type="button" onClick={reset}>
        Try again
      </Button>
      {!interrupted && path !== "/" && (
        <Link href="/" className="ml-4 underline">
          All markets
        </Link>
      )}
    </section>
  );
}
