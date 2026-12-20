import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useHubFallback } from '@/api/polling';
import { qk } from '@/api/queryKeys';
import type { BillDto } from '@/api/types';
import { withOverride } from '@/shared/lib/override';
import { usePrintStore } from '@/stores/printStore';
import { billingApi, type BillFilter, type DiscountRequest, type SplitMode } from './api';
import { InvoiceReceipt } from './components/InvoiceReceipt';

export const useBill = (id: number) =>
  useQuery({ queryKey: qk.bills.detail(id), queryFn: () => billingApi.get(id), enabled: id > 0 });
export const useBills = (f: BillFilter, enabled = true) =>
  useQuery({
    queryKey: qk.bills.list({ ...f }),
    queryFn: () => billingApi.list(f),
    placeholderData: (p) => p,
    enabled,
  });
export const useDiscountSchemes = () =>
  useQuery({ queryKey: qk.discounts(true), queryFn: billingApi.discounts, staleTime: 10 * 60_000 });

/**
 * Cashier queue. Opening, billing, paying and voiding raise TableStatusChanged on the tables hub, which refreshes both
 * lists (app/useTablesHub.ts), so the 20-second poll runs only while the hub is down. Opening a takeaway order and
 * part payments are not pushed, so a 2-minute safety poll stays on while live.
 */
export function useBillingQueue() {
  const live = useHubFallback('tables', 20_000, 2 * 60_000);
  const awaiting = useQuery({ queryKey: qk.orders.list({ status: 'Open' }), queryFn: billingApi.awaiting, ...live });
  const unpaid = useQuery({
    queryKey: qk.bills.list({ queue: true }),
    // the two pages are independent: fetch them in parallel, not one after the other
    queryFn: async () => {
      const [partly, open] = await Promise.all([billingApi.partlyPaid(), billingApi.unpaid()]);
      return [...partly.items, ...open.items];
    },
    ...live,
  });
  return { awaiting, unpaid };
}

function useBillUpdated(id: number) {
  const qc = useQueryClient();
  return (bill: BillDto) => {
    qc.setQueryData(qk.bills.detail(id), bill);
    void qc.invalidateQueries({ queryKey: qk.bills.list({}).slice(0, 2) });
  };
}

/** Generate the bill(s); never optimistic because invoice numbers come from the server (FR-BIL-02). */
export function useGenerateBills() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: {
      orderId: number;
      mode: SplitMode;
      ways?: number;
      groups?: { orderItemId: number; quantity: number }[][];
      rowVersion: string;
    }) =>
      billingApi.generate(v.orderId, {
        mode: v.mode,
        ways: v.ways ?? null,
        groups: v.groups ?? null,
        rowVersion: v.rowVersion,
      }),
    onSettled: (_r, _e, v) => {
      void qc.invalidateQueries({ queryKey: [...qk.orders.all, 'list'] });
      void qc.invalidateQueries({ queryKey: qk.orders.detail(v.orderId) });
      void qc.invalidateQueries({ queryKey: [...qk.bills.all, 'list'] });
      void qc.invalidateQueries({ queryKey: qk.tables.all });
    },
  });
}

/** Discount (FR-BIL-05): over the approval limit the API asks for discount.approve, so the PIN dialog opens. */
export function useApplyDiscount(id: number) {
  const done = useBillUpdated(id);
  return useMutation({
    mutationFn: (body: DiscountRequest) => withOverride((h) => billingApi.discount(id, body, h)),
    onSuccess: done,
  });
}

export function useSetBillCustomer(id: number) {
  const done = useBillUpdated(id);
  return useMutation({
    mutationFn: (body: { customerId?: number | null; buyerName?: string | null; buyerPan?: string | null }) =>
      billingApi.setCustomer(id, body),
    onSuccess: done,
  });
}

export function useVoidBill(id: number) {
  const qc = useQueryClient();
  const done = useBillUpdated(id);
  return useMutation({
    mutationFn: (reason: string) => withOverride((h) => billingApi.void(id, reason, h)),
    onSuccess: (bill) => {
      done(bill);
      void qc.invalidateQueries({ queryKey: [...qk.orders.all, 'list'] });
      void qc.invalidateQueries({ queryKey: qk.orders.detail(bill.orderId) });
      void qc.invalidateQueries({ queryKey: qk.tables.all });
      void qc.invalidateQueries({ queryKey: qk.shifts.all });
    },
  });
}

/** Prints the invoice in the 80 mm frame. Reprints need bill.reprint or a manager PIN and print COPY (FR-BIL-06). */
export function usePrintBill() {
  const qc = useQueryClient();
  const print = usePrintStore((s) => s.print);
  return useMutation({
    mutationFn: (id: number) => withOverride((h) => billingApi.print(id, h)),
    onSuccess: (invoice) => {
      print(`Invoice ${invoice.invoiceNo}`, <InvoiceReceipt invoice={invoice} />);
      void qc.invalidateQueries({ queryKey: qk.bills.detail(invoice.billId) });
    },
  });
}

export const useEmailBill = (id: number) => useMutation({ mutationFn: (to: string) => billingApi.email(id, to) });
export const useSmsBill = (id: number) => useMutation({ mutationFn: (phone: string) => billingApi.sms(id, phone) });
