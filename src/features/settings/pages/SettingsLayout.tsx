import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { Label, Select } from '@/shared/components/ui/input';
import { Card } from '@/shared/components/ui/misc';
import { cn } from '@/shared/lib/cn';
import { useAuthStore } from '@/stores/authStore';
import { SETTINGS_GROUPS, sectionsFor } from '../sections';

/**
 * Settings shell: every administrative and configurable area in one place. A grouped section list on tablets and
 * terminals, a section picker on phones; each section is a routed page with its own guard and title.
 */
export function Component() {
  const { t } = useTranslation();
  const perms = useAuthStore((s) => s.permissions);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const pickerId = useId();
  const sections = sectionsFor(perms);
  const current = sections.find((s) => pathname === `/settings/${s.id}` || pathname.startsWith(`/settings/${s.id}/`));
  const groups = SETTINGS_GROUPS.map((g) => ({ group: g, list: sections.filter((s) => s.group === g) })).filter(
    (g) => g.list.length,
  );

  if (!sections.length) return <Outlet />;
  return (
    <div className="tablet:grid-cols-[14rem_minmax(0,1fr)] pos:grid-cols-[16rem_minmax(0,1fr)] grid gap-4">
      <div className="tablet:sticky tablet:top-0 tablet:self-start">
        <div className="tablet:hidden space-y-1">
          <Label htmlFor={pickerId}>{t('Settings section')}</Label>
          <Select
            id={pickerId}
            value={current?.id ?? ''}
            onChange={(e) => e.target.value && void navigate(`/settings/${e.target.value}`)}
          >
            {!current && <option value="">{t('Choose a section')}</option>}
            {groups.map(({ group, list }) => (
              <optgroup key={group} label={t(group)}>
                {list.map((s) => (
                  <option key={s.id} value={s.id}>
                    {t(s.label)}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>
        </div>
        <nav aria-label={t('Settings')} className="tablet:block hidden">
          <Card className="p-2">
            {groups.map(({ group, list }) => (
              <div key={group} className="mb-2 last:mb-0">
                <div className="text-muted px-3 pt-2 pb-1 text-xs font-semibold tracking-wide uppercase">
                  {t(group)}
                </div>
                <ul className="space-y-0.5">
                  {list.map((s) => (
                    <li key={s.id}>
                      <NavLink
                        to={`/settings/${s.id}`}
                        className={({ isActive }) =>
                          cn(
                            'flex min-h-11 items-center gap-2 rounded-[6px] px-3 text-sm',
                            isActive ? 'bg-primary-tint text-primary font-medium' : 'text-ink hover:bg-canvas',
                          )
                        }
                      >
                        <s.icon className="size-4 shrink-0" aria-hidden />
                        {t(s.label)}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </Card>
        </nav>
      </div>
      <div className="min-w-0">
        <Outlet />
      </div>
    </div>
  );
}
