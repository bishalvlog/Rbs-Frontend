import { useTranslation } from 'react-i18next';
import { useReportCatalog } from '@/features/reports';
import { PageHeader } from '@/shared/components/PageHeader';
import { ErrorState, LoadingState } from '@/shared/components/StatusPages';
import { REPORT_LABEL_MAX, type ReportEntryDto } from '../api';
import { LayoutEditor, type RowInfo } from '../components/LayoutEditor';
import { toEditorRows, toReportEntries } from '../editorState';
import { useLayoutSettings, useSaveLayout } from '../hooks';
import { catalogList, mergeLayout } from '../layout';

/** Settings > Reports: order, names and visibility of the reports list. */
export function Component() {
  const { t } = useTranslation();
  const layout = useLayoutSettings();
  const catalog = useReportCatalog();
  const save = useSaveLayout();

  if (catalog.error) {
    return (
      <div>
        <PageHeader title={t('Reports')} />
        <ErrorState problem={catalog.error} onRetry={() => void catalog.refetch()} />
      </div>
    );
  }
  if (!layout.data || !catalog.data) {
    return (
      <div>
        <PageHeader title={t('Reports')} />
        <LoadingState />
      </div>
    );
  }
  const reports = catalogList(catalog.data);
  const current = layout.data;
  const rowsFor = (saved: readonly ReportEntryDto[]) => toEditorRows(mergeLayout(reports, (r) => r.key, saved));
  const info = (key: string): RowInfo => ({ name: t(catalog.data[key] ?? key) });

  return (
    <LayoutEditor
      title={t('Reports')}
      description={t('Choose the order and names of the reports list for everyone.')}
      initialRows={rowsFor(current.reports)}
      info={info}
      labelMax={REPORT_LABEL_MAX}
      fallback={current.fallback}
      pending={save.isPending}
      savedMessage={t('Reports list saved')}
      notes={t(
        'Hiding a report only removes it from the list: it still opens from a direct link, and permissions do not change.',
      )}
      // the navigation layout is saved unchanged alongside (PUT takes both lists)
      onSave={async (rows) =>
        rowsFor((await save.mutateAsync({ nav: current.nav, reports: toReportEntries(rows) })).reports ?? [])
      }
      onReset={async () => rowsFor((await save.mutateAsync({ nav: current.nav, reports: [] })).reports ?? [])}
    />
  );
}
