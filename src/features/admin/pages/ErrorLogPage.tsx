import { Copy, ExternalLink } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { fieldErrors, toProblem } from '@/api/problem';
import type { ErrorLogDto, ErrorLogSummaryDto, ErrorSeverity, ErrorStatus, ErrorType } from '@/api/types';
import { Can } from '@/shared/components/Can';
import { DataTable } from '@/shared/components/DataTable';
import { DateRangePicker } from '@/shared/components/DateRangePicker';
import { FormField } from '@/shared/components/FormField';
import { PageHeader } from '@/shared/components/PageHeader';
import { notify, showProblem } from '@/shared/components/ProblemToast';
import { SearchBox } from '@/shared/components/SearchBox';
import { ErrorState, LoadingState } from '@/shared/components/StatusPages';
import { Button } from '@/shared/components/ui/button';
import { Dialog, DialogContent, DialogFooter } from '@/shared/components/ui/dialog';
import { Select, Textarea } from '@/shared/components/ui/input';
import { Badge } from '@/shared/components/ui/misc';
import { Perm } from '@/shared/constants/permissions';
import type { Tone } from '@/shared/constants/enums';
import { localDateTime } from '@/shared/lib/dates';
import { useAuthStore } from '@/stores/authStore';
import { AdminNav } from '../components/AdminNav';
import { useErrorLog, useErrorLogs, useErrorModules, useSetErrorStatus } from '../hooks';

export const ERROR_TYPES: ErrorType[] = ['Api', 'User', 'Database', 'External', 'Frontend', 'Job'];
export const SEVERITIES: ErrorSeverity[] = ['Info', 'Warning', 'Error', 'Critical'];
export const STATUSES: ErrorStatus[] = ['New', 'InProgress', 'Resolved', 'Ignored'];

const SEVERITY_TONE: Record<ErrorSeverity, Tone> = {
  Info: 'neutral',
  Warning: 'warning',
  Error: 'danger',
  Critical: 'danger',
};
const STATUS_TONE: Record<ErrorStatus, Tone> = {
  New: 'info',
  InProgress: 'warning',
  Resolved: 'success',
  Ignored: 'neutral',
};
const LABELS: Record<string, string> = { Api: 'API', InProgress: 'In progress' };

/** The filter of the list, read from and written to the address bar so a filtered view can be shared. */
export function errorFilterFrom(params: URLSearchParams) {
  const pick = <T extends string>(key: string, allowed: readonly T[]) => {
    const v = params.get(key);
    return v && (allowed as readonly string[]).includes(v) ? [v as T] : undefined;
  };
  return {
    from: params.get('from') || undefined,
    to: params.get('to') || undefined,
    type: pick('type', ERROR_TYPES),
    severity: pick('severity', SEVERITIES),
    status: pick('status', STATUSES),
    module: params.get('module') || undefined,
    search: params.get('search') || undefined,
    page: Math.max(1, Number(params.get('page') ?? 1) || 1),
    pageSize: 50,
  };
}

function Tag({ value, tones }: { value: string; tones: Record<string, Tone> }) {
  const { t } = useTranslation();
  return <Badge tone={tones[value] ?? 'neutral'}>{t(LABELS[value] ?? value)}</Badge>;
}

/** Error log (docs/specs/error-logging.md AC23–AC27): every saved error, newest first; original details are read-only. */
export function Component() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const [openId, setOpenId] = useState<number | null>(null);
  const filter = errorFilterFrom(params);
  const logs = useErrorLogs(filter);
  const modules = useErrorModules();
  const update = (patch: Record<string, string | undefined>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries({ page: '1', ...patch })) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    setParams(next);
  };

  return (
    <div>
      <PageHeader
        title={t('Administration')}
        actions={
          <Can perm={Perm.ErrorManage}>
            <BackgroundJobsButton />
          </Can>
        }
      />
      <AdminNav />
      <p className="text-muted mb-3 text-sm">{t('Errors older than 3 months are deleted automatically.')}</p>
      <DataTable<ErrorLogSummaryDto>
        data={logs.data?.items}
        loading={logs.isLoading}
        error={logs.error}
        onRetry={() => void logs.refetch()}
        csvName="error-log"
        emptyTitle={t('No errors match')}
        getRowId={(r) => String(r.errorLogId)}
        onRowClick={(r) => setOpenId(r.errorLogId)}
        paging={{
          page: filter.page,
          pageSize: filter.pageSize,
          total: logs.data?.total ?? 0,
          onPageChange: (p) => update({ page: String(p) }),
        }}
        toolbar={
          <>
            <DateRangePicker
              value={{ from: filter.from ?? '', to: filter.to ?? '' }}
              onChange={(r) => update({ from: r.from, to: r.to })}
            />
            <SearchBox
              value={filter.search ?? ''}
              onChange={(search) => update({ search })}
              placeholder={t('Reference or message')}
              className="w-56"
            />
            <Select
              aria-label={t('Type')}
              value={filter.type?.[0] ?? ''}
              onChange={(e) => update({ type: e.target.value })}
              className="w-36"
            >
              <option value="">{t('All types')}</option>
              {ERROR_TYPES.map((v) => (
                <option key={v} value={v}>
                  {t(LABELS[v] ?? v)}
                </option>
              ))}
            </Select>
            <Select
              aria-label={t('Severity')}
              value={filter.severity?.[0] ?? ''}
              onChange={(e) => update({ severity: e.target.value })}
              className="w-36"
            >
              <option value="">{t('All severities')}</option>
              {SEVERITIES.map((v) => (
                <option key={v} value={v}>
                  {t(v)}
                </option>
              ))}
            </Select>
            <Select
              aria-label={t('Status')}
              value={filter.status?.[0] ?? ''}
              onChange={(e) => update({ status: e.target.value })}
              className="w-36"
            >
              <option value="">{t('All statuses')}</option>
              {STATUSES.map((v) => (
                <option key={v} value={v}>
                  {t(LABELS[v] ?? v)}
                </option>
              ))}
            </Select>
            <Select
              aria-label={t('Module')}
              value={filter.module ?? ''}
              onChange={(e) => update({ module: e.target.value })}
              className="w-40"
            >
              <option value="">{t('All modules')}</option>
              {(modules.data ?? []).map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </Select>
          </>
        }
        columns={[
          {
            header: t('When'),
            accessorKey: 'createdAt',
            cell: (c) => (
              <span className="whitespace-nowrap tabular-nums">{localDateTime(c.row.original.createdAt)}</span>
            ),
          },
          {
            header: t('Reference'),
            accessorKey: 'referenceId',
            cell: (c) => (
              <button
                type="button"
                className="text-primary font-mono text-xs font-medium hover:underline"
                onClick={() => setOpenId(c.row.original.errorLogId)}
              >
                {c.row.original.referenceId}
              </button>
            ),
          },
          {
            header: t('Severity'),
            accessorKey: 'severity',
            cell: (c) => <Tag value={c.row.original.severity} tones={SEVERITY_TONE} />,
          },
          {
            header: t('Type'),
            accessorKey: 'errorType',
            cell: (c) => t(LABELS[c.row.original.errorType] ?? c.row.original.errorType),
          },
          { header: t('Module'), accessorKey: 'module' },
          {
            header: t('Message'),
            accessorKey: 'errorMessage',
            cell: (c) => <span className="line-clamp-2 max-w-md break-words">{c.row.original.errorMessage}</span>,
          },
          { header: t('User'), id: 'user', accessorFn: (r) => r.userName ?? '' },
          {
            header: t('Status'),
            accessorKey: 'status',
            cell: (c) => <Tag value={c.row.original.status} tones={STATUS_TONE} />,
          },
        ]}
      />
      <ErrorDetailDialog id={openId} onOpen={setOpenId} />
    </div>
  );
}

/** Opens the Hangfire dashboard (clean-up job runs and retries); the server checks error.manage again (AC33). */
function BackgroundJobsButton() {
  const { t } = useTranslation();
  const open = () => {
    const token = useAuthStore.getState().accessToken;
    if (!token) return;
    window.open(
      `${import.meta.env.VITE_API_URL ?? ''}/hangfire?access_token=${encodeURIComponent(token)}`,
      '_blank',
      'noopener',
    );
  };
  return (
    <Button variant="secondary" onClick={open}>
      <ExternalLink /> {t('Background jobs')}
    </Button>
  );
}

function Field({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? 'tablet:col-span-2' : undefined}>
      <dt className="text-muted text-xs font-semibold">{label}</dt>
      <dd className="text-sm break-words">{children ?? '—'}</dd>
    </div>
  );
}

function pretty(text: string) {
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text;
  }
}

function Block({ label, text }: { label: string; text?: string | null }) {
  const { t } = useTranslation();
  if (!text) return null;
  const copy = () =>
    navigator.clipboard?.writeText(text).then(
      () => notify.success(t('Copied')),
      () => undefined,
    );
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <span className="text-muted text-xs font-semibold">{label}</span>
        <Button variant="ghost" size="sm" onClick={copy} aria-label={`${t('Copy')} ${label}`}>
          <Copy /> {t('Copy')}
        </Button>
      </div>
      <pre
        className="bg-canvas max-h-72 overflow-auto rounded-[6px] p-2 font-mono text-xs break-words whitespace-pre-wrap"
        tabIndex={0}
      >
        {pretty(text)}
      </pre>
    </div>
  );
}

/** Every column of one error, the rows of the same request, and (with error.manage) the status form. */
function ErrorDetailDialog({ id, onOpen }: { id: number | null; onOpen: (id: number | null) => void }) {
  const { t } = useTranslation();
  const detail = useErrorLog(id);
  const e = detail.data;
  return (
    <Dialog open={id !== null} onOpenChange={(open) => !open && onOpen(null)}>
      <DialogContent
        size="xl"
        title={e ? `${t('Error')} ${e.referenceId}` : t('Error')}
        description={e ? localDateTime(e.createdAt) : undefined}
      >
        <div className="space-y-4 overflow-y-auto p-4">
          {detail.isLoading && <LoadingState rows={6} />}
          {detail.error && <ErrorState problem={detail.error} onRetry={() => void detail.refetch()} />}
          {e && <ErrorDetail e={e} onOpen={onOpen} />}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ErrorDetail({ e, onOpen }: { e: ErrorLogDto; onOpen: (id: number) => void }) {
  const { t } = useTranslation();
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Tag value={e.severity} tones={SEVERITY_TONE} />
        <Badge>{t(LABELS[e.errorType] ?? e.errorType)}</Badge>
        <Badge>{t(e.source)}</Badge>
        <Tag value={e.status} tones={STATUS_TONE} />
      </div>
      <dl className="tablet:grid-cols-4 grid gap-3">
        <Field label={t('Message')} wide>
          {e.errorMessage}
        </Field>
        <Field label={t('Shown to the user')} wide>
          {e.userMessage}
        </Field>
        <Field label={t('Error code')}>{e.errorCode}</Field>
        <Field label={t('Exception')}>{e.exceptionType}</Field>
        <Field label={t('Module')}>{e.module}</Field>
        <Field label={t('Where')}>
          {e.className ? `${e.className}${e.methodName ? `.${e.methodName}` : ''}` : e.methodName}
        </Field>
        <Field label={t('Request')}>{e.httpMethod ? `${e.httpMethod} ${e.endpoint ?? ''}` : e.endpoint}</Field>
        <Field label={t('HTTP status')}>{e.statusCode}</Field>
        <Field label={t('Duration')}>{e.durationMs != null ? `${e.durationMs} ms` : null}</Field>
        <Field label={t('Page')}>{e.pageUrl}</Field>
        <Field label={t('User')}>
          {e.userName ? `${e.userName}${e.userRole ? ` (${e.userRole})` : ''}` : e.userRole}
        </Field>
        <Field label={t('Outlet')}>{e.outletId}</Field>
        <Field label={t('IP address')}>{e.ipAddress}</Field>
        <Field label={t('Version')}>{e.appVersion ? `${e.appVersion} · ${e.environment}` : e.environment}</Field>
        <Field label={t('Correlation id')} wide>
          <span className="font-mono text-xs">{e.correlationId}</span>
        </Field>
        <Field label={t('Device')} wide>
          {e.userAgent}
        </Field>
      </dl>
      <Block label={t('Stack trace')} text={e.stackTrace} />
      <Block label={t('Inner exceptions')} text={e.innerException} />
      <Block label={t('Query string')} text={e.queryParams} />
      <Block label={t('Request body')} text={e.requestBody} />
      {e.related.length > 0 && (
        <div>
          <div className="text-muted mb-1 text-xs font-semibold">{t('Other errors of the same request')}</div>
          <ul className="divide-border border-border divide-y rounded-[6px] border">
            {e.related.map((r) => (
              <li key={r.errorLogId}>
                <button
                  type="button"
                  className="hover:bg-canvas flex min-h-11 w-full items-center gap-3 px-3 text-left text-sm"
                  onClick={() => onOpen(r.errorLogId)}
                >
                  <span className="text-primary font-mono text-xs">{r.referenceId}</span>
                  <Tag value={r.severity} tones={SEVERITY_TONE} />
                  <span className="truncate">{r.errorMessage}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="border-border rounded-[6px] border p-3">
        <div className="mb-2 text-sm font-semibold">{t('Resolution')}</div>
        {e.resolvedAt && (
          <p className="text-muted mb-2 text-sm">
            {t('Closed by {{name}} on {{when}}', {
              name: e.resolvedByName ?? `#${e.resolvedBy}`,
              when: localDateTime(e.resolvedAt),
            })}
          </p>
        )}
        <Can
          perm={Perm.ErrorManage}
          fallback={<p className="text-sm whitespace-pre-wrap">{e.resolutionNote ?? '—'}</p>}
        >
          <StatusForm key={`${e.errorLogId}-${e.status}`} e={e} />
        </Can>
      </div>
    </>
  );
}

/** Status and note; the note is required to resolve or ignore (AC26). */
export function StatusForm({ e }: { e: Pick<ErrorLogDto, 'errorLogId' | 'status' | 'resolutionNote'> }) {
  const { t } = useTranslation();
  const save = useSetErrorStatus();
  const [status, setStatus] = useState<ErrorStatus>(e.status);
  const [note, setNote] = useState(e.resolutionNote ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const closing = status === 'Resolved' || status === 'Ignored';
  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (closing && !note.trim()) {
      setErrors({ resolutionNote: t('Say what was done (or why it is ignored).') });
      return;
    }
    if (note.length > 1000) {
      setErrors({ resolutionNote: t('At most 1000 characters.') });
      return;
    }
    setErrors({});
    save.mutate(
      { id: e.errorLogId, status, resolutionNote: note.trim() || null },
      {
        onSuccess: () => notify.success(t('Status saved')),
        onError: (err) => {
          const p = toProblem(err);
          if (p.status === 400) setErrors(fieldErrors(p));
          else showProblem(err);
        },
      },
    );
  };
  return (
    <form onSubmit={submit} className="tablet:grid-cols-[12rem_1fr] grid gap-3" noValidate>
      <FormField label={t('Status')}>
        <Select value={status} onChange={(ev) => setStatus(ev.target.value as ErrorStatus)}>
          {STATUSES.map((v) => (
            <option key={v} value={v}>
              {t(LABELS[v] ?? v)}
            </option>
          ))}
        </Select>
      </FormField>
      <FormField label={closing ? t('Note (required)') : t('Note')} error={errors.resolutionNote}>
        <Textarea rows={3} maxLength={1000} value={note} onChange={(ev) => setNote(ev.target.value)} />
      </FormField>
      <DialogFooter className="tablet:col-span-2">
        <Button type="submit" loading={save.isPending}>
          {t('Save status')}
        </Button>
      </DialogFooter>
    </form>
  );
}
