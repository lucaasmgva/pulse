/**
 * @arquivo  packages/ui/src/button.tsx
 * @resumo   Implementa o botão base acessível e extensível do design system Pulse.
 * @porque   Slot do Radix evita wrappers extras ao compor um link sem perder a semântica correta.
 * @antes    Um componente Button frequentemente forçava <button> mesmo ao navegar.
 * @agora    asChild delega o elemento ao consumidor, preservando HTML semântico.
 * @modulo   M2 React 19
 */
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from './lib/cn.js';

const buttonVariants = cva(
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--pulse-radius-md)] px-4 py-2 font-semibold outline-none transition focus-visible:ring-2 focus-visible:ring-[var(--pulse-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--pulse-surface)] disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none',
  {
    variants: {
      variant: {
        primary: 'bg-[var(--pulse-accent)] text-slate-950 hover:bg-[var(--pulse-accent-strong)]',
        secondary:
          'border border-[var(--pulse-border)] bg-[var(--pulse-surface-raised)] text-[var(--pulse-text)] hover:bg-[var(--pulse-accent-soft)]',
      },
    },
    defaultVariants: { variant: 'primary' },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  readonly asChild?: boolean;
  readonly children: ReactNode;
}

export function Button({ asChild = false, className, variant, ...props }: ButtonProps) {
  const Comp = asChild ? Slot : 'button';
  return <Comp className={cn(buttonVariants({ variant }), className)} {...props} />;
}
