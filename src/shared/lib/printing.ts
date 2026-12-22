import { http } from '@/api/client';
import type { InvoiceDto } from '@/api/types';

/** Fetches the invoice for printing; the API counts prints and marks reprints COPY (FR-BIL-06). */
export const fetchInvoice = (billId: number, headers?: Record<string, string>) =>
  http.get<InvoiceDto>(`/bills/${billId}/print`, { params: { format: 'json' }, headers });

/** ESC/POS bytes for a local print agent (multi-printer setups). */
export const fetchEscPos = (billId: number, headers?: Record<string, string>) =>
  http.get<ArrayBuffer>(`/bills/${billId}/print`, {
    params: { format: 'escpos' },
    responseType: 'arraybuffer',
    headers,
  });
