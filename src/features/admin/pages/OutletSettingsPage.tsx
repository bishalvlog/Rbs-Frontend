import { zodResolver } from '@hookform/resolvers/zod';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { qk } from '@/api/queryKeys';
import type { KitchenStationDto, OutletSettingsDto } from '@/api/types';
import { Can } from '@/shared/components/Can';
import { DataTable } from '@/shared/components/DataTable';
import { FormDialog } from '@/shared/components/FormDialog';
import { FormField, FormGrid, SwitchField } from '@/shared/components/FormField';
import { PageHeader } from '@/shared/components/PageHeader';
import { notify } from '@/shared/components/ProblemToast';
import { ErrorState, LoadingState } from '@/shared/components/StatusPages';
import { Button } from '@/shared/components/ui/button';
import { Input, Textarea } from '@/shared/components/ui/input';
import { Card, CardHeader } from '@/shared/components/ui/misc';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/components/ui/tabs';
import { Perm } from '@/shared/constants/permissions';
import { applyServerErrors } from '@/shared/lib/formErrors';
import { blankToNull } from '@/shared/lib/validation';
import { adminApi, type OutletInput, type OutletSettingsInput, type StationInput } from '../api';
import { ActiveBadge } from '../components/ActiveBadge';
import { AdminNav } from '../components/AdminNav';
import { useAdminMutation, useSettings, useStations } from '../hooks';
import { outletSchema, settingsSchema, stationSchema, type OutletForm, type SettingsForm, type StationForm } from '../schemas';

/** Outlet settings (FR-ADM-01): business details, rates, receipt text, approval limits, KOT ageing, loyalty and kitchen stations. */
export function Component() {
  const { t } = useTranslation();
  const settings = useSettings();
  return (
    <div>
      <PageHeader title={t('Administration')} />
      <AdminNav />
      <Tabs defaultValue="general">
        <TabsList>
          <TabsTrigger value="general">{t('General')}</TabsTrigger>
          <TabsTrigger value="stations">{t('Kitchen stations')}</TabsTrigger>
          <Can perm={Perm.OutletSwitch}><TabsTrigger value="outlets">{t('New outlet')}</TabsTrigger></Can>
        </TabsList>
        <TabsContent value="general">
          {settings.isLoading ? <LoadingState /> : settings.error || !settings.data ? <ErrorState problem={settings.error} onRetry={() => void settings.refetch()} /> : <SettingsEditor settings={settings.data} />}
        </TabsContent>
        <TabsContent value="stations"><Stations /></TabsContent>
        <TabsContent value="outlets"><NewOutlet /></TabsContent>
      </Tabs>
    </div>
  );
}

function SettingsEditor({ settings }: { settings: OutletSettingsDto }) {
  const { t } = useTranslation();
  const save = useAdminMutation((body: OutletSettingsInput) => adminApi.saveSettings(body), qk.settings);
  const form = useForm<SettingsForm>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      ...settings,
      address: settings.address ?? '',
      phone: settings.phone ?? '',
      panVatNo: settings.panVatNo ?? '',
      receiptHeader: settings.receiptHeader ?? '',
      receiptFooter: settings.receiptFooter ?? '',
    },
  });
  const e = form.formState.errors;
  const msg = (m?: string) => (m ? t(m) : undefined);
  const num = (name: keyof SettingsForm, label: string, hint?: string, step = '1') => (
    <FormField label={label} hint={hint} error={msg(e[name]?.message)}>
      <Input type="number" step={step} inputMode="decimal" {...form.register(name, { valueAsNumber: true })} />
    </FormField>
  );
  const submit = form.handleSubmit(async (v) => {
    try {
      const saved = await save.mutateAsync({
        ...v,
        address: blankToNull(v.address),
        phone: blankToNull(v.phone),
        panVatNo: blankToNull(v.panVatNo),
        receiptHeader: blankToNull(v.receiptHeader),
        receiptFooter: blankToNull(v.receiptFooter),
      });
      form.reset({ ...v, name: saved.name });
      notify.success(t('Settings saved'));
    } catch (err) {
      applyServerErrors(form, err);
    }
  });
  return (
    <form onSubmit={(ev) => void submit(ev)} noValidate className="space-y-4">
      <Card className="p-4">
        <CardHeader title={t('Business details')} />
        <FormGrid>
          <FormField label={t('Outlet name')} error={msg(e.name?.message)}><Input {...form.register('name')} /></FormField>
          <FormField label={t('PAN/VAT number')} hint={t('Printed on every tax invoice')} error={msg(e.panVatNo?.message)}><Input inputMode="numeric" {...form.register('panVatNo')} /></FormField>
          <FormField label={t('Phone')} error={msg(e.phone?.message)}><Input inputMode="tel" {...form.register('phone')} /></FormField>
          <FormField label={t('Address')} error={msg(e.address?.message)}><Input {...form.register('address')} /></FormField>
        </FormGrid>
      </Card>
      <Card className="p-4">
        <CardHeader title={t('Rates and approvals')} />
        <FormGrid className="tablet:grid-cols-3">
          {num('vatRate', t('VAT rate (%)'), t('Applied to new bills; issued bills keep their rate'), '0.01')}
          {num('serviceChargeRate', t('Service charge (%)'), undefined, '0.01')}
          {num('discountApprovalLimitPct', t('Discount approval above (%)'), t('Bigger discounts need a manager PIN'), '0.01')}
          {num('loyaltyPointsPer100', t('Loyalty points per Rs 100'), undefined, '0.01')}
          {num('loyaltyPointValue', t('Value of one point (Rs)'), undefined, '0.01')}
        </FormGrid>
      </Card>
      <Card className="p-4">
        <CardHeader title={t('Kitchen and reservations')} />
        <FormGrid className="tablet:grid-cols-4">
          {num('kotAmberMinutes', t('KOT turns amber after (min)'))}
          {num('kotRedMinutes', t('KOT turns red after (min)'))}
          {num('reservationSlotMinutes', t('Reservation length (min)'))}
          {num('noShowAfterMinutes', t('No-show after (min)'))}
        </FormGrid>
      </Card>
      <Card className="p-4">
        <CardHeader title={t('Receipt')} />
        <FormGrid>
          <FormField label={t('Header text')} error={msg(e.receiptHeader?.message)}><Textarea maxLength={500} {...form.register('receiptHeader')} /></FormField>
          <FormField label={t('Footer text')} error={msg(e.receiptFooter?.message)}><Textarea maxLength={500} {...form.register('receiptFooter')} /></FormField>
        </FormGrid>
      </Card>
      <div className="flex items-center justify-end gap-3">
        <span className="text-sm text-muted">{t('Fiscal year {{fy}}', { fy: settings.currentFiscalYear })} · {settings.currencyCode}</span>
        <Button type="submit" loading={save.isPending} disabled={!form.formState.isDirty}>{t('Save settings')}</Button>
      </div>
    </form>
  );
}

function Stations() {
  const { t } = useTranslation();
  const list = useStations();
  const [editing, setEditing] = useState<{ station?: KitchenStationDto } | null>(null);
  return (
    <>
      <DataTable<KitchenStationDto>
        data={list.data}
        loading={list.isLoading}
        error={list.error}
        onRetry={() => void list.refetch()}
        emptyTitle={t('No kitchen stations')}
        onRowClick={(s) => setEditing({ station: s })}
        toolbar={<Button size="sm" onClick={() => setEditing({})}><Plus />{t('New station')}</Button>}
        columns={[
          { header: t('Code'), accessorKey: 'code' },
          { header: t('Name'), accessorKey: 'name' },
          { header: t('Status'), accessorKey: 'isActive', cell: (c) => <ActiveBadge active={c.row.original.isActive} /> },
        ]}
      />
      {editing && <StationDialog station={editing.station} onClose={() => setEditing(null)} />}
    </>
  );
}

function StationDialog({ station, onClose }: { station?: KitchenStationDto; onClose: () => void }) {
  const { t } = useTranslation();
  const save = useAdminMutation((body: StationInput) => adminApi.stations.save(station?.kitchenStationId, body), qk.stations, qk.menu.all);
  const form = useForm<StationForm>({ resolver: zodResolver(stationSchema), defaultValues: { code: station?.code ?? '', name: station?.name ?? '', isActive: station?.isActive ?? true } });
  const e = form.formState.errors;
  const submit = form.handleSubmit(async (v) => {
    try {
      await save.mutateAsync({ ...v, code: v.code.trim().toUpperCase(), name: v.name.trim() });
      notify.success(t('Kitchen station saved'));
      onClose();
    } catch (err) {
      applyServerErrors(form, err);
    }
  });
  return (
    <FormDialog title={station ? t('Edit kitchen station') : t('New kitchen station')} size="md" pending={save.isPending} onSubmit={(ev) => void submit(ev)} onClose={onClose}>
      <div className="space-y-4">
        <FormField label={t('Code')} hint={t('Shown on KOTs, for example BAR or GRILL')} error={e.code?.message && t(e.code.message)}><Input className="uppercase" {...form.register('code')} /></FormField>
        <FormField label={t('Name')} error={e.name?.message && t(e.name.message)}><Input {...form.register('name')} /></FormField>
        <SwitchField control={form.control} name="isActive" label={t('Active')} />
      </div>
    </FormDialog>
  );
}

function NewOutlet() {
  const { t } = useTranslation();
  const create = useAdminMutation((body: OutletInput) => adminApi.createOutlet(body), qk.me);
  const form = useForm<OutletForm>({ resolver: zodResolver(outletSchema), defaultValues: { name: '', address: '', phone: '', panVatNo: '' } });
  const e = form.formState.errors;
  const msg = (m?: string) => (m ? t(m) : undefined);
  const submit = form.handleSubmit(async (v) => {
    try {
      const o = await create.mutateAsync({ name: v.name.trim(), address: blankToNull(v.address), phone: blankToNull(v.phone), panVatNo: blankToNull(v.panVatNo) });
      notify.success(t('Outlet {{name}} created. Switch to it from the top bar to set it up.', { name: o.name }));
      form.reset();
    } catch (err) {
      applyServerErrors(form, err);
    }
  });
  return (
    <Card className="max-w-2xl p-4">
      <CardHeader title={t('Add an outlet')} />
      <p className="mb-4 text-sm text-muted">{t('A new outlet starts with default rates and keeps its own tables, menu, stock and invoice numbering. Switch to it to add kitchen stations, tables and the menu.')}</p>
      <form onSubmit={(ev) => void submit(ev)} noValidate className="space-y-4">
        <FormGrid>
          <FormField label={t('Outlet name')} error={msg(e.name?.message)}><Input {...form.register('name')} /></FormField>
          <FormField label={t('PAN/VAT number')} error={msg(e.panVatNo?.message)}><Input inputMode="numeric" {...form.register('panVatNo')} /></FormField>
          <FormField label={t('Phone')} error={msg(e.phone?.message)}><Input {...form.register('phone')} /></FormField>
          <FormField label={t('Address')} error={msg(e.address?.message)}><Input {...form.register('address')} /></FormField>
        </FormGrid>
        <div className="flex justify-end"><Button type="submit" loading={create.isPending}>{t('Create outlet')}</Button></div>
      </form>
    </Card>
  );
}
