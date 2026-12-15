import { useMutation, useQuery } from '@tanstack/react-query';
import { UserPlus, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { http } from '@/api/client';
import { qk } from '@/api/queryKeys';
import type { CustomerDto, Paged } from '@/api/types';
import { showProblem } from './ProblemToast';
import { SearchBox } from './SearchBox';
import { Button } from './ui/button';
import { Input, Label } from './ui/input';

/** Phone or name search with quick add (FR-CUS-01); used by takeaway orders, bills and reservations. */
export function CustomerPicker({ value, onChange }: { value: CustomerDto | null; onChange: (c: CustomerDto | null) => void }) {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const results = useQuery({
    queryKey: qk.customers.search(search, 1),
    queryFn: () => http.get<Paged<CustomerDto>>('/customers', { params: { search, page: 1, pageSize: 8 } }),
    enabled: search.trim().length >= 2,
  });
  const create = useMutation({ mutationFn: (body: { fullName: string; phone: string }) => http.post<CustomerDto>('/customers', body) });

  if (value)
    return (
      <div className="flex items-center justify-between rounded-[6px] border border-primary bg-primary-tint px-3 py-2">
        <div>
          <p className="font-semibold">{value.fullName}</p>
          <p className="text-xs text-muted">{value.phone} · {t('{{n}} points', { n: value.loyaltyPoints })}</p>
        </div>
        <Button size="icon" variant="ghost" onClick={() => onChange(null)} aria-label={t('Remove customer')}><X /></Button>
      </div>
    );

  if (adding)
    return (
      <div className="space-y-2 rounded-[6px] border border-border p-3">
        <div className="grid gap-2 tablet:grid-cols-2">
          <div className="space-y-1"><Label htmlFor="new-cust-name">{t('Full name')}</Label><Input id="new-cust-name" value={name} onChange={(e) => setName(e.target.value)} /></div>
          <div className="space-y-1"><Label htmlFor="new-cust-phone">{t('Phone')}</Label><Input id="new-cust-phone" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
        </div>
        <div className="flex justify-end gap-2">
          <Button size="sm" variant="ghost" onClick={() => setAdding(false)}>{t('Cancel')}</Button>
          <Button
            size="sm"
            loading={create.isPending}
            disabled={name.trim().length < 2 || !/^[0-9+]{7,20}$/.test(phone.trim())}
            onClick={() =>
              create.mutate({ fullName: name.trim(), phone: phone.trim() }, { onSuccess: (c) => { onChange(c); setAdding(false); }, onError: (e) => showProblem(e) })
            }
          >
            {t('Add customer')}
          </Button>
        </div>
      </div>
    );

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <SearchBox value={search} onChange={setSearch} placeholder={t('Search by phone or name')} shortcut={false} className="flex-1" />
        <Button variant="secondary" onClick={() => { setAdding(true); setPhone(/^\d+$/.test(search) ? search : ''); setName(/^\d+$/.test(search) ? '' : search); }}>
          <UserPlus />{t('New')}
        </Button>
      </div>
      {results.data && (
        <ul className="max-h-56 divide-y divide-border overflow-y-auto rounded-[6px] border border-border" role="listbox" aria-label={t('Customers')}>
          {results.data.items.length === 0 && <li className="p-3 text-sm text-muted">{t('No customer found')}</li>}
          {results.data.items.map((c) => (
            <li key={c.customerId}>
              <button type="button" role="option" aria-selected={false} className="flex min-h-11 w-full items-center justify-between px-3 py-2 text-left hover:bg-primary-tint" onClick={() => onChange(c)}>
                <span>{c.fullName}<span className="block text-xs text-muted">{c.phone}</span></span>
                <span className="text-xs text-muted">{t('{{n}} points', { n: c.loyaltyPoints })}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
