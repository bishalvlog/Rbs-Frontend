import { useTranslation } from 'react-i18next';
import { NAV_ITEMS } from '@/app/navigation';
import { PageHeader } from '@/shared/components/PageHeader';
import { LoadingState } from '@/shared/components/StatusPages';
import { NAV_LABEL_MAX, NAV_SECTIONS, type NavEntryDto } from '../api';
import { LayoutEditor, type RowInfo } from '../components/LayoutEditor';
import { toEditorRows, toNavEntries } from '../editorState';
import { useLayoutSettings, useSaveLayout } from '../hooks';
import { LOCKED_NAV_KEYS, mergeLayout } from '../layout';

const navRows = (nav: readonly NavEntryDto[]) =>
  toEditorRows(
    mergeLayout(NAV_ITEMS, (i) => i.id, nav, LOCKED_NAV_KEYS),
    (i) => i.section,
  );
const defaultSection = (key: string) => NAV_ITEMS.find((i) => i.id === key)?.section;

/** Settings > Navigation menu: order, names, sections and visibility of the sidebar and POS tab entries. */
export function Component() {
  const { t } = useTranslation();
  const layout = useLayoutSettings();
  const save = useSaveLayout();

  if (layout.isLoading || !layout.data) {
    return (
      <div>
        <PageHeader title={t('Navigation menu')} />
        <LoadingState />
      </div>
    );
  }
  // the report layout is saved unchanged alongside (PUT takes both lists)
  const current = layout.data;
  const info = (key: string): RowInfo => {
    const item = NAV_ITEMS.find((i) => i.id === key)!;
    return {
      name: t(item.label),
      icon: item.icon,
      locked: LOCKED_NAV_KEYS.includes(key) ? t('Always shown, so settings can always be reached.') : undefined,
    };
  };

  return (
    <LayoutEditor
      title={t('Navigation menu')}
      description={t('Choose the order, names and sections of the sidebar and POS tabs for everyone.')}
      initialRows={navRows(current.nav)}
      info={info}
      sections={NAV_SECTIONS}
      labelMax={NAV_LABEL_MAX}
      fallback={current.fallback}
      pending={save.isPending}
      savedMessage={t('Navigation menu saved')}
      notes={t('Hiding an item does not change permissions. People only ever see the items their role allows.')}
      onSave={async (rows) =>
        navRows(
          (await save.mutateAsync({ nav: toNavEntries(rows, defaultSection), reports: current.reports })).nav ?? [],
        )
      }
      onReset={async () => navRows((await save.mutateAsync({ nav: [], reports: current.reports })).nav ?? [])}
    />
  );
}
