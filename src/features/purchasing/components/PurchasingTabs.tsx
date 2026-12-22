import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router';
import { cn } from '@/shared/lib/cn';

/** Sub-navigation between suppliers and purchase orders. */
export function PurchasingTabs() {
  const { t } = useTranslation();
  const link = ({ isActive }: { isActive: boolean }) =>
    cn(
      'inline-flex min-h-11 items-center border-b-2 px-4 text-sm font-medium',
      isActive ? 'border-primary text-primary' : 'border-transparent text-muted hover:text-ink',
    );
  return (
    <nav aria-label={t('Purchasing')} className="border-border mb-4 flex gap-2 border-b">
      <NavLink to="/purchasing/orders" className={link}>
        {t('Purchase orders')}
      </NavLink>
      <NavLink to="/purchasing/suppliers" className={link}>
        {t('Suppliers')}
      </NavLink>
    </nav>
  );
}
