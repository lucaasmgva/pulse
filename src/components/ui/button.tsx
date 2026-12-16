import { cva } from "class-variance-authority";
import { Slot } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-lg border px-4 py-2 font-medium focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring enabled:hover:underline disabled:cursor-not-allowed disabled:opacity-60",
  {
    variants: {
      pressed: {
        true: "border-primary bg-primary text-primary-foreground",
        false: "border-muted-foreground bg-background text-foreground",
      },
    },
  },
);

export function Button({
  className,
  asChild = false,
  ...props
}: ComponentProps<"button"> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "button";
  return (
    <Comp
      data-slot="button"
      className={cn(
        buttonVariants({
          pressed:
            props["aria-pressed"] === true || props["aria-pressed"] === "true",
        }),
        className,
      )}
      {...props}
    />
  );
}
