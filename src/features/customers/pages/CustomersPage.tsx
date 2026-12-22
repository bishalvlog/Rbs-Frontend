import { UserPlus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router';
import type { CustomerDto } from '@/api/types';
import { DataTable } from '@/shared/components/DataTable';
import { Money } from '@/shared/components/Money';
import { PageHeader } from '@/shared/components/PageHeader';
import { SearchBox } from '@/shared/components/SearchBox';
import { Button } from '@/shared/components/ui/button';
import { CustomerFormDialog } from '../components/CustomerFormDialog';
import { useCustomers } from '../hooks';

/** Customers (FR-CUS-01 to 03): search by phone or name, add, open history and loyalty. */
export function Component() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const search = params.get('q') ?? '';
  const page = Number(params.get('page') ?? 1);
  const list = useCustomers(search, page);
  const [adding, setAdding] = useState(false);
  return (
    <div>
      <PageHeader
        title={t('Customers')}
        actions={
          <Button onClick={() => setAdding(true)}>
            <UserPlus />
            {t('New customer')}
          </Button>
        }
      />
      <DataTable<CustomerDto>
        data={list.data?.items}
        loading={list.isLoading}
        error={list.error}
        csvName="customers"
        onRowClick={(c) => navigate(`/customers/${c.customerId}`)}
        paging={{
          page,
          pageSize: 25,
          total: list.data?.total ?? 0,
          onPageChange: (p) => setParams({ q: search, page: String(p) }),
        }}
        toolbar={
          <SearchBox
            value={search}
            onChange={(q) => setParams({ q, page: '1' })}
            placeholder={t('Search by phone or name')}
            className="w-72"
          />
        }
        columns={[
          { header: t('Name'), accessorKey: 'fullName' },
          { header: t('Phone'), accessorKey: 'phone' },
          { header: t('Email'), accessorKey: 'email' },
          { header: t('PAN'), accessorKey: 'panNo' },
          { header: t('Points'), accessorKey: 'loyaltyPoints' },
          {
            header: t('Credit due'),
            accessorKey: 'creditOutstanding',
            cell: (c) =>
              c.row.original.creditOutstanding ? (
                <Money value={c.row.original.creditOutstanding} className="text-danger" />
              ) : (
                ''
              ),
          },
        ]}
      />
      {adding && <CustomerFormDialog onClose={() => setAdding(false)} />}
    </div>
  );
}
