import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router';
import type { CustomerDto, OrderType } from '@/api/types';
import { CustomerPicker } from '@/shared/components/CustomerPicker';
import { Money } from '@/shared/components/Money';
import { showProblem } from '@/shared/components/ProblemToast';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { Button } from '@/shared/components/ui/button';
import { Label, Textarea } from '@/shared/components/ui/input';
import { Card, CardHeader } from '@/shared/components/ui/misc';
import { Tabs, TabsList, TabsTrigger } from '@/shared/components/ui/tabs';
import { localTime } from '@/shared/lib/dates';
import { newId } from '@/shared/lib/ids';
import { useOpenOrder, useOrders } from '../hooks';

/** New takeaway or delivery order, plus the open ones of that type (/orders/new?type=). */
export function Component() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const type: OrderType = params.get('type') === 'delivery' ? 'Delivery' : 'Takeaway';
  const [customer, setCustomer] = useState<CustomerDto | null>(null);
  const [notes, setNotes] = useState('');
  const openOrder = useOpenOrder();
  const openOrders = useOrders({ status: 'Open', type });
  const needsAddress = type === 'Delivery' && !customer?.address && notes.trim().length < 5;

  const start = async () => {
    try {
      const order = await openOrder.mutateAsync({
        orderType: type,
        guestCount: 1,
        customerId: customer?.customerId ?? null,
        notes: notes.trim() || null,
        clientId: newId(),
      });
      navigate(`/orders/${order.orderId}`);
    } catch (e) {
      showProblem(e);
    }
  };

  return (
    <div className="tablet:grid-cols-2 mx-auto grid max-w-5xl gap-4 p-4">
      <h1 className="sr-only">{t('Takeaway and delivery')}</h1>
      <Card>
        <CardHeader title={t('New order')} />
        <div className="space-y-4 p-4">
          <Tabs value={type} onValueChange={(v) => setParams({ type: v.toLowerCase() }, { replace: true })}>
            <TabsList>
              <TabsTrigger value="Takeaway">{t('Takeaway')}</TabsTrigger>
              <TabsTrigger value="Delivery">{t('Delivery')}</TabsTrigger>
            </TabsList>
          </Tabs>
          <div className="space-y-1">
            <span className="text-sm font-medium">
              {type === 'Delivery' ? t('Customer') : t('Customer (optional)')}
            </span>
            <CustomerPicker value={customer} onChange={setCustomer} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="order-notes">{type === 'Delivery' ? t('Delivery address and notes') : t('Notes')}</Label>
            <Textarea id="order-notes" value={notes} maxLength={300} onChange={(e) => setNotes(e.target.value)} />
            {type === 'Delivery' && customer?.address && (
              <p className="text-muted text-xs">
                {t('Saved address')}: {customer.address}
              </p>
            )}
          </div>
          <Button
            size="lg"
            className="w-full"
            loading={openOrder.isPending}
            disabled={type === 'Delivery' && (!customer || needsAddress)}
            onClick={() => void start()}
          >
            {t('Start order')}
          </Button>
        </div>
      </Card>
      <Card>
        <CardHeader title={t('Open {{type}} orders', { type: t(type).toLowerCase() })} />
        <ul className="divide-border divide-y">
          {openOrders.data?.length === 0 && <li className="text-muted p-4 text-sm">{t('None right now.')}</li>}
          {openOrders.data?.map((o) => (
            <li key={o.orderId}>
              <Link
                to={`/orders/${o.orderId}`}
                className="hover:bg-primary-tint/40 flex min-h-14 items-center justify-between gap-2 px-4 py-2"
              >
                <span>
                  <span className="font-semibold">#{o.orderNo}</span> {o.customerName && `· ${o.customerName}`}
                  <span className="text-muted block text-xs">
                    {localTime(o.orderedAt)} · {t('{{n}} items', { n: o.itemCount })}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <Money value={o.estimatedTotal} />
                  <StatusBadge status={o.status} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
