import { zodResolver } from '@hookform/resolvers/zod';
import { Banknote, CalendarDays, ImagePlus, Plus, QrCode, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { qk } from '@/api/queryKeys';
import type { KitchenStationDto, OutletSettingsDto, PaymentMethod } from '@/api/types';
import { DataTable } from '@/shared/components/DataTable';
import { FormDialog } from '@/shared/components/FormDialog';
import { FormField, FormGrid, SwitchField } from '@/shared/components/FormField';
import { ImageCropDialog } from '@/shared/components/ImageCropDialog';
import { notify, showProblem } from '@/shared/components/ProblemToast';
import { Button } from '@/shared/components/ui/button';
import { Input, Textarea } from '@/shared/components/ui/input';
import { Card, CardHeader, Switch } from '@/shared/components/ui/misc';
import { DEFAULT_PAYMENT_METHODS, PAYMENT_LABELS, SELECTABLE_PAYMENT_METHODS } from '@/shared/constants/enums';
import { cn } from '@/shared/lib/cn';
import { applyServerErrors } from '@/shared/lib/formErrors';
import {
  apiAssetUrl,
  IMAGE_OUTPUT,
  IMAGE_TYPES,
  MAX_IMAGE_BYTES,
  MAX_ORIGINAL_BYTES,
  type CroppedImageKind,
} from '@/shared/lib/outletImages';
import { blankToNull } from '@/shared/lib/validation';
import { adminApi, type OutletInput, type OutletSettingsInput, type StationInput } from '../api';
import { useAdminMutation, useStations } from '../hooks';
import {
  outletSchema,
  settingsSchema,
  stationSchema,
  type OutletForm,
  type SettingsForm,
  type StationForm,
} from '../schemas';
import { ActiveBadge } from './ActiveBadge';

// Outlet settings (FR-ADM-01), shown as the General, Branding, Kitchen stations and New outlet settings sections.

export function SettingsEditor({ settings }: { settings: OutletSettingsDto }) {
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
      calendarSystem: settings.calendarSystem ?? 'BS',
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
          <FormField label={t('Outlet name')} error={msg(e.name?.message)}>
            <Input {...form.register('name')} />
          </FormField>
          <FormField
            label={t('PAN/VAT number')}
            hint={t('Printed on every tax invoice')}
            error={msg(e.panVatNo?.message)}
          >
            <Input inputMode="numeric" {...form.register('panVatNo')} />
          </FormField>
          <FormField label={t('Phone')} error={msg(e.phone?.message)}>
            <Input inputMode="tel" {...form.register('phone')} />
          </FormField>
          <FormField label={t('Address')} error={msg(e.address?.message)}>
            <Input {...form.register('address')} />
          </FormField>
        </FormGrid>
      </Card>
      <Card className="p-4">
        <CardHeader title={t('Rates and approvals')} />
        <FormGrid className="tablet:grid-cols-3">
          {num('vatRate', t('VAT rate (%)'), t('Applied to new bills; issued bills keep their rate'), '0.01')}
          {num('serviceChargeRate', t('Service charge (%)'), undefined, '0.01')}
          {num(
            'discountApprovalLimitPct',
            t('Discount approval above (%)'),
            t('Bigger discounts need a manager PIN'),
            '0.01',
          )}
          {num('loyaltyPointsPer100', t('Loyalty points per Rs 100'), undefined, '0.01')}
          {num('loyaltyPointValue', t('Value of one point (Rs)'), undefined, '0.01')}
        </FormGrid>
      </Card>
      <Card className="p-4">
        <CardHeader title={t('Calendar')} />
        <div className="space-y-1">
          <p className="text-ink text-sm font-medium">{t('Show and enter dates in')}</p>
          <Controller
            control={form.control}
            name="calendarSystem"
            render={({ field }) => (
              // Same look as the English / नेपाली language switch.
              <div
                className="bg-canvas rounded-input inline-flex items-center gap-1 p-1"
                role="group"
                aria-label={t('Show and enter dates in')}
              >
                <CalendarDays className="text-muted mx-1 size-4" aria-hidden />
                {(
                  [
                    ['BS', t('Bikram Sambat (BS)')],
                    ['AD', t('Gregorian (AD)')],
                  ] as const
                ).map(([code, title]) => (
                  <button
                    key={code}
                    type="button"
                    title={title}
                    onClick={() => field.onChange(code)}
                    aria-pressed={field.value === code}
                    className={cn(
                      'h-9 rounded-[4px] px-3 text-sm',
                      field.value === code ? 'text-primary bg-white font-semibold shadow-sm' : 'text-muted',
                    )}
                  >
                    {code}
                  </button>
                ))}
              </div>
            )}
          />
          <p className="text-muted text-xs">
            {t('Applies to every date field on every till of this outlet. Bills always print both BS and AD.')}
          </p>
        </div>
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
          <FormField label={t('Header text')} error={msg(e.receiptHeader?.message)}>
            <Textarea maxLength={500} {...form.register('receiptHeader')} />
          </FormField>
          <FormField label={t('Footer text')} error={msg(e.receiptFooter?.message)}>
            <Textarea maxLength={500} {...form.register('receiptFooter')} />
          </FormField>
        </FormGrid>
      </Card>
      <div className="flex items-center justify-end gap-3">
        <span className="text-muted text-sm">
          {t('Fiscal year {{fy}}', { fy: settings.currentFiscalYear })} · {settings.currencyCode}
        </span>
        <Button type="submit" loading={save.isPending} disabled={!form.formState.isDirty}>
          {t('Save settings')}
        </Button>
      </div>
    </form>
  );
}

const METHOD_INFO: Partial<Record<PaymentMethod, { icon: typeof Banknote; hint: string }>> = {
  Cash: { icon: Banknote, hint: 'Notes and coins; the till works out the change' },
  FonepayQr: { icon: QrCode, hint: 'The customer scans your QR; the cashier enters the transaction ID' },
};

/**
 * Settings > General > Payment methods: which methods the tills offer, and the QR picture shown when the customer pays
 * by QR. Each switch and upload saves at once (it is not part of the Save settings form above).
 */
export function PaymentSettings({ settings }: { settings: OutletSettingsDto }) {
  const { t } = useTranslation();
  const save = useAdminMutation((methods: PaymentMethod[]) => adminApi.savePaymentMethods(methods), qk.settings);
  const on = settings.paymentMethods ?? DEFAULT_PAYMENT_METHODS;
  const toggle = async (method: PaymentMethod, checked: boolean) => {
    const next = checked ? [...on, method] : on.filter((m) => m !== method);
    if (next.length === 0) return void notify.warning(t('Keep at least one payment method on.'));
    try {
      await save.mutateAsync(next);
      notify.success(t('Payment methods saved'));
    } catch (err) {
      showProblem(err);
    }
  };
  return (
    <Card className="p-4" aria-label={t('Payment methods')}>
      <CardHeader title={t('Payment methods')} className="px-0 pt-0" />
      <p className="text-muted mb-3 text-sm">{t('What the cashier can take at this outlet. Changes save at once.')}</p>
      <div className="tablet:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] grid gap-6">
        <div className="space-y-2">
          {SELECTABLE_PAYMENT_METHODS.map((m) => {
            const info = METHOD_INFO[m];
            const Icon = info?.icon ?? Banknote;
            return (
              <label
                key={m}
                className="rounded-input border-border flex min-h-14 items-center justify-between gap-3 border px-3 py-2 text-sm"
              >
                <span className="flex items-center gap-3">
                  <Icon className="text-primary size-5" aria-hidden />
                  <span>
                    <span className="font-medium">{t(PAYMENT_LABELS[m])}</span>
                    {info && <span className="text-muted block text-xs">{t(info.hint)}</span>}
                  </span>
                </span>
                <Switch
                  checked={on.includes(m)}
                  disabled={save.isPending}
                  onCheckedChange={(checked) => void toggle(m, checked)}
                  aria-label={t(PAYMENT_LABELS[m])}
                />
              </label>
            );
          })}
        </div>
        <PaymentQrSlot url={settings.paymentQrUrl} enabled={on.includes('FonepayQr')} />
      </div>
    </Card>
  );
}

/** The outlet's payment QR: cropped to a square (zoom out to keep a whole QR poster) and saved at 1024 px. */
function PaymentQrSlot({ url, enabled }: { url?: string | null; enabled: boolean }) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const upload = useAdminMutation((file: File) => adminApi.uploadImage('paymentQr', file), qk.settings);
  const remove = useAdminMutation(() => adminApi.deleteImage('paymentQr'), qk.settings);
  const src = apiAssetUrl(url);
  // the picked picture waiting in the cropper; it is only uploaded once cropped
  const [picked, setPicked] = useState<File | null>(null);

  const onPick = (file: File | undefined) => {
    if (input.current) input.current.value = '';
    if (!file) return;
    if (!IMAGE_TYPES.split(',').includes(file.type))
      return void notify.warning(t('Upload a PNG, JPEG or WebP picture.'));
    if (file.size > MAX_ORIGINAL_BYTES)
      return void notify.warning(t('The picture is too large.'), t('Choose a picture up to 25 MB.'));
    setPicked(file);
  };
  const onCropped = async (file: File) => {
    try {
      await upload.mutateAsync(file);
      setPicked(null);
      notify.success(t('QR code saved'));
    } catch (err) {
      showProblem(err);
    }
  };
  const onRemove = async () => {
    try {
      await remove.mutateAsync(undefined);
      notify.success(t('QR code removed'));
    } catch (err) {
      showProblem(err);
    }
  };

  return (
    <div className="space-y-2">
      <div className="text-sm font-medium">{t('Payment QR code')}</div>
      <div className="border-border bg-canvas rounded-card grid aspect-square max-w-56 place-items-center overflow-hidden border border-dashed">
        {src ? (
          <img src={src} alt={t('Payment QR code')} className="size-full bg-white object-contain p-2" />
        ) : (
          <QrCode className="text-muted size-10" aria-hidden />
        )}
      </div>
      <p className="text-muted text-xs">
        {enabled
          ? t('Shown to the cashier on the QR tab when taking payment. You crop it to a square before it is uploaded.')
          : t('Switch QR on to offer it at the till.')}
      </p>
      <input
        ref={input}
        type="file"
        accept={IMAGE_TYPES}
        className="hidden"
        aria-label={t('Payment QR code')}
        onChange={(e) => onPick(e.target.files?.[0])}
      />
      <ImageCropDialog
        file={picked}
        title={t('Crop the QR code')}
        output={IMAGE_OUTPUT.paymentQr}
        allowEmpty
        maxBytes={MAX_IMAGE_BYTES.paymentQr}
        name="payment-qr"
        onCancel={() => setPicked(null)}
        onConfirm={onCropped}
      />
      <div className="flex gap-2">
        <Button
          type="button"
          size="sm"
          variant="secondary"
          loading={upload.isPending}
          onClick={() => input.current?.click()}
        >
          <ImagePlus />
          {src ? t('Replace') : t('Upload')}
        </Button>
        {src && (
          <Button
            type="button"
            size="sm"
            variant="danger-outline"
            loading={remove.isPending}
            onClick={() => void onRemove()}
          >
            <Trash2 />
            {t('Remove')}
          </Button>
        )}
      </div>
    </div>
  );
}

/** Logo and banner (shown in the top bar and on the sign-in page). Each upload saves at once. */
export function Branding({ settings }: { settings: OutletSettingsDto }) {
  const { t } = useTranslation();
  return (
    <Card className="p-4" aria-label={t('Branding')}>
      <div className="tablet:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] grid gap-4">
        <ImageSlot
          kind="logo"
          url={settings.logoUrl}
          label={t('Logo')}
          hint={t('Square; you crop it before it is uploaded')}
        />
        <ImageSlot
          kind="banner"
          url={settings.bannerUrl}
          label={t('Banner')}
          hint={t('Wide 8:3 picture; you crop it before it is uploaded')}
        />
      </div>
    </Card>
  );
}

function ImageSlot({
  kind,
  url,
  label,
  hint,
}: {
  kind: CroppedImageKind;
  url?: string | null;
  label: string;
  hint: string;
}) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const upload = useAdminMutation((file: File) => adminApi.uploadImage(kind, file), qk.settings);
  const remove = useAdminMutation(() => adminApi.deleteImage(kind), qk.settings);
  const src = apiAssetUrl(url);
  // the picked picture waiting in the cropper; it is only uploaded once cropped
  const [picked, setPicked] = useState<File | null>(null);

  const onPick = (file: File | undefined) => {
    if (input.current) input.current.value = '';
    if (!file) return;
    if (!IMAGE_TYPES.split(',').includes(file.type))
      return void notify.warning(t('Upload a PNG, JPEG or WebP picture.'));
    if (file.size > MAX_ORIGINAL_BYTES)
      return void notify.warning(t('The picture is too large.'), t('Choose a picture up to 25 MB.'));
    setPicked(file);
  };
  const onCropped = async (file: File) => {
    try {
      await upload.mutateAsync(file);
      setPicked(null);
      notify.success(t('{{name}} saved', { name: label }));
    } catch (err) {
      showProblem(err);
    }
  };
  const onRemove = async () => {
    try {
      await remove.mutateAsync(undefined);
      notify.success(t('{{name}} removed', { name: label }));
    } catch (err) {
      showProblem(err);
    }
  };

  return (
    <div className="space-y-2">
      <div className="text-sm font-medium">{label}</div>
      <div
        className={`border-border bg-canvas rounded-card grid place-items-center overflow-hidden border border-dashed ${kind === 'logo' ? 'aspect-square max-w-40' : 'aspect-[8/3]'}`}
      >
        {src ? (
          <img
            src={src}
            alt={label}
            className={kind === 'logo' ? 'size-full object-contain p-2' : 'size-full object-cover'}
          />
        ) : (
          <ImagePlus className="text-muted size-8" aria-hidden />
        )}
      </div>
      <p className="text-muted text-xs">{hint}</p>
      <input
        ref={input}
        type="file"
        accept={IMAGE_TYPES}
        className="hidden"
        onChange={(e) => onPick(e.target.files?.[0])}
      />
      <ImageCropDialog
        file={picked}
        title={kind === 'logo' ? t('Crop the logo') : t('Crop the banner')}
        output={IMAGE_OUTPUT[kind]}
        allowEmpty={kind === 'logo'}
        maxBytes={MAX_IMAGE_BYTES[kind]}
        name={kind}
        onCancel={() => setPicked(null)}
        onConfirm={onCropped}
      />
      <div className="flex gap-2">
        <Button
          type="button"
          size="sm"
          variant="secondary"
          loading={upload.isPending}
          onClick={() => input.current?.click()}
        >
          <ImagePlus />
          {src ? t('Replace') : t('Upload')}
        </Button>
        {src && (
          <Button
            type="button"
            size="sm"
            variant="danger-outline"
            loading={remove.isPending}
            onClick={() => void onRemove()}
          >
            <Trash2 />
            {t('Remove')}
          </Button>
        )}
      </div>
    </div>
  );
}

export function Stations() {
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
        toolbar={
          <Button size="sm" onClick={() => setEditing({})}>
            <Plus />
            {t('New station')}
          </Button>
        }
        columns={[
          { header: t('Code'), accessorKey: 'code' },
          { header: t('Name'), accessorKey: 'name' },
          {
            header: t('Status'),
            accessorKey: 'isActive',
            cell: (c) => <ActiveBadge active={c.row.original.isActive} />,
          },
        ]}
      />
      {editing && <StationDialog station={editing.station} onClose={() => setEditing(null)} />}
    </>
  );
}

function StationDialog({ station, onClose }: { station?: KitchenStationDto; onClose: () => void }) {
  const { t } = useTranslation();
  const save = useAdminMutation(
    (body: StationInput) => adminApi.stations.save(station?.kitchenStationId, body),
    qk.stations,
    qk.menu.all,
  );
  const form = useForm<StationForm>({
    resolver: zodResolver(stationSchema),
    defaultValues: { code: station?.code ?? '', name: station?.name ?? '', isActive: station?.isActive ?? true },
  });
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
    <FormDialog
      title={station ? t('Edit kitchen station') : t('New kitchen station')}
      size="md"
      pending={save.isPending}
      unchanged={!!station && !form.formState.isDirty}
      onSubmit={(ev) => void submit(ev)}
      onClose={onClose}
    >
      <div className="space-y-4">
        <FormField
          label={t('Code')}
          hint={t('Shown on KOTs, for example BAR or GRILL')}
          error={e.code?.message && t(e.code.message)}
        >
          <Input className="uppercase" {...form.register('code')} />
        </FormField>
        <FormField label={t('Name')} error={e.name?.message && t(e.name.message)}>
          <Input {...form.register('name')} />
        </FormField>
        <SwitchField control={form.control} name="isActive" label={t('Active')} />
      </div>
    </FormDialog>
  );
}

export function NewOutlet() {
  const { t } = useTranslation();
  const create = useAdminMutation((body: OutletInput) => adminApi.createOutlet(body), qk.me);
  const form = useForm<OutletForm>({
    resolver: zodResolver(outletSchema),
    defaultValues: { name: '', address: '', phone: '', panVatNo: '' },
  });
  const e = form.formState.errors;
  const msg = (m?: string) => (m ? t(m) : undefined);
  const submit = form.handleSubmit(async (v) => {
    try {
      const o = await create.mutateAsync({
        name: v.name.trim(),
        address: blankToNull(v.address),
        phone: blankToNull(v.phone),
        panVatNo: blankToNull(v.panVatNo),
      });
      notify.success(t('Outlet {{name}} created. Switch to it from the top bar to set it up.', { name: o.name }));
      form.reset();
    } catch (err) {
      applyServerErrors(form, err);
    }
  });
  return (
    <Card className="max-w-2xl p-4">
      <CardHeader title={t('Add an outlet')} />
      <p className="text-muted mb-4 text-sm">
        {t(
          'A new outlet starts with default rates and keeps its own tables, menu, stock and invoice numbering. Switch to it to add kitchen stations, tables and the menu.',
        )}
      </p>
      <form onSubmit={(ev) => void submit(ev)} noValidate className="space-y-4">
        <FormGrid>
          <FormField label={t('Outlet name')} error={msg(e.name?.message)}>
            <Input {...form.register('name')} />
          </FormField>
          <FormField label={t('PAN/VAT number')} error={msg(e.panVatNo?.message)}>
            <Input inputMode="numeric" {...form.register('panVatNo')} />
          </FormField>
          <FormField label={t('Phone')} error={msg(e.phone?.message)}>
            <Input {...form.register('phone')} />
          </FormField>
          <FormField label={t('Address')} error={msg(e.address?.message)}>
            <Input {...form.register('address')} />
          </FormField>
        </FormGrid>
        <div className="flex justify-end">
          <Button type="submit" loading={create.isPending}>
            {t('Create outlet')}
          </Button>
        </div>
      </form>
    </Card>
  );
}
