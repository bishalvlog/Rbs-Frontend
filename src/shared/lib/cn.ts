import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

/** tailwind-merge taught the design tokens, so `rounded-card` in a className overrides a component's `rounded-input`. */
const twMerge = extendTailwindMerge({
  extend: { theme: { radius: ['input', 'card'] } },
});

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));
