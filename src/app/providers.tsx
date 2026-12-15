import { QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { PinDialog } from '@/shared/components/PinDialog';
import { PrintFrame } from '@/shared/components/PrintFrame';
import { Toaster } from '@/shared/components/ProblemToast';
import { TooltipProvider } from '@/shared/components/ui/misc';
import { createQueryClient } from './queryClient';

/** App-wide providers and the singletons every screen can call: PIN approval dialog, print frame, toasts. */
export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(createQueryClient);
  return (
    <QueryClientProvider client={client}>
      <TooltipProvider delayDuration={300}>
        {children}
        <PinDialog />
        <PrintFrame />
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}
