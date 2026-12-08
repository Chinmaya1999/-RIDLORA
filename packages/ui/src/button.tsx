import { cva, type VariantProps } from 'class-variance-authority';
import { clsx } from 'clsx';
import type { ButtonHTMLAttributes } from 'react';
import { twMerge } from 'tailwind-merge';

export const buttonStyles = cva(
  'stitch-btn inline-flex items-center justify-center rounded-control text-sm font-medium uppercase tracking-[0.14em] transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:pointer-events-none disabled:opacity-40',
  {
    variants: {
      variant: {
        primary: 'bg-accent text-accent-ink hover:opacity-85',
        outline: 'border border-ink text-ink hover:bg-ink hover:text-surface',
      },
      size: { md: 'h-11 px-6', lg: 'h-13 px-9' },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonStyles>;

export function Button({ className, variant, size, type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={twMerge(clsx(buttonStyles({ variant, size }), className))} {...props} />;
}
