import type { PaymentMethod } from '@/api/types';
import { DEFAULT_PAYMENT_METHODS, SELECTABLE_PAYMENT_METHODS } from '@/shared/constants/enums';
import { useOutletSettings } from './useOutletSettings';

/**
 * The payment methods switched on for this outlet (Settings > General > Payment methods), in the order the app lists
 * them, and the outlet's payment QR picture link. Until the settings load, the default Cash and QR are offered.
 */
export function usePaymentMethods(): { methods: PaymentMethod[]; qrUrl: string | null } {
  const settings = useOutletSettings().data;
  const on = settings?.paymentMethods ?? DEFAULT_PAYMENT_METHODS;
  const methods = SELECTABLE_PAYMENT_METHODS.filter((m) => on.includes(m));
  return { methods: methods.length ? methods : DEFAULT_PAYMENT_METHODS, qrUrl: settings?.paymentQrUrl ?? null };
}
