import type { ComponentType } from 'react';
import { createBrowserRouter, Navigate, type RouteObject } from 'react-router';
import { AdminRedirect, SettingsIndexRedirect } from '@/features/settings';
import { ProtectedRoute } from '@/shared/components/Can';
import { NotFoundPage, RouteErrorPage } from '@/shared/components/StatusPages';
import { Perm } from '@/shared/constants/permissions';
import { GuestOnly, HomeRedirect, RequirePasswordChanged, RequireShift } from './guards';
import { AppShell } from './layouts/AppShell';
import { AuthLayout } from './layouts/AuthLayout';
import { KdsLayout } from './layouts/KdsLayout';
import { PosLayout } from './layouts/PosLayout';
import { SessionGate } from './SessionGate';

type PageModule = { Component: ComponentType };
/** Code-split page: each page module exports `Component` (React Router lazy routes). */
const page = (load: () => Promise<PageModule>): Pick<RouteObject, 'lazy'> => ({
  lazy: async () => ({ Component: (await load()).Component }),
});

/** One guard per permission, as in the frontend design's route table. */
const guarded = (perm: string, children: RouteObject[]): RouteObject => ({
  element: <ProtectedRoute perm={perm} />,
  children,
});

export const routes: RouteObject[] = [
  {
    element: <SessionGate />,
    errorElement: <RouteErrorPage />,
    // shown for the instant the first lazy page chunk loads
    hydrateFallbackElement: <div className="bg-canvas min-h-dvh" aria-busy />,
    children: [
      {
        element: <AuthLayout />,
        children: [
          {
            element: <GuestOnly />,
            children: [{ path: '/login', ...page(() => import('@/features/auth/pages/LoginPage')) }],
          },
        ],
      },
      {
        element: <ProtectedRoute />,
        children: [
          {
            element: <RequirePasswordChanged />,
            children: [
              {
                element: <PosLayout />,
                children: [
                  guarded(Perm.TableView, [
                    { path: '/tables', ...page(() => import('@/features/tables/pages/FloorPlanPage')) },
                  ]),
                  guarded(Perm.OrderCreate, [
                    { path: '/orders/new', ...page(() => import('@/features/orders/pages/NewOrderPage')) },
                    { path: '/orders/:orderId', ...page(() => import('@/features/orders/pages/OrderPage')) },
                  ]),
                  guarded(Perm.BillCreate, [
                    {
                      element: <RequireShift />,
                      children: [
                        { path: '/billing', ...page(() => import('@/features/billing/pages/BillingQueuePage')) },
                        { path: '/billing/:billId', ...page(() => import('@/features/billing/pages/BillPage')) },
                      ],
                    },
                  ]),
                ],
              },
              {
                element: <KdsLayout />,
                children: [
                  guarded(Perm.KotUpdate, [
                    { path: '/kitchen/:station?', ...page(() => import('@/features/kitchen/pages/KitchenPage')) },
                  ]),
                ],
              },
              {
                element: <AppShell />,
                children: [
                  {
                    path: '/',
                    element: (
                      <HomeRedirect>
                        <ProtectedRoute perm={Perm.ReportView} />
                      </HomeRedirect>
                    ),
                    children: [{ index: true, ...page(() => import('@/features/dashboard/pages/DashboardPage')) }],
                  },
                  { path: '/profile', ...page(() => import('@/features/auth/pages/ProfilePage')) },
                  { path: '/home', ...page(() => import('@/features/dashboard/pages/HomePage')) },
                  guarded(Perm.BillPrint, [
                    { path: '/bills', ...page(() => import('@/features/billing/pages/BillHistoryPage')) },
                  ]),
                  guarded(Perm.ShiftManage, [
                    { path: '/shifts', ...page(() => import('@/features/shifts/pages/ShiftsPage')) },
                  ]),
                  guarded(Perm.CustomerView, [
                    { path: '/customers', ...page(() => import('@/features/customers/pages/CustomersPage')) },
                    { path: '/customers/:id', ...page(() => import('@/features/customers/pages/CustomerDetailPage')) },
                  ]),
                  guarded(Perm.ReservationManage, [
                    { path: '/reservations', ...page(() => import('@/features/reservations/pages/ReservationsPage')) },
                  ]),
                  guarded(Perm.MenuManage, [
                    { path: '/menu', ...page(() => import('@/features/menu/pages/MenuPage')) },
                    { path: '/menu/add-ons', ...page(() => import('@/features/menu/pages/ModifierGroupsPage')) },
                    { path: '/menu/items/:id/recipe', ...page(() => import('@/features/menu/pages/RecipePage')) },
                  ]),
                  guarded(Perm.StockView, [
                    { path: '/inventory', ...page(() => import('@/features/inventory/pages/InventoryPage')) },
                  ]),
                  guarded(Perm.StockAdjust, [
                    {
                      path: '/inventory/adjustments',
                      ...page(() => import('@/features/inventory/pages/AdjustmentsPage')),
                    },
                  ]),
                  guarded(Perm.PurchaseManage, [
                    { path: '/purchasing', element: <Navigate to="/purchasing/orders" replace /> },
                    {
                      path: '/purchasing/suppliers',
                      ...page(() => import('@/features/purchasing/pages/SuppliersPage')),
                    },
                    {
                      path: '/purchasing/orders',
                      ...page(() => import('@/features/purchasing/pages/PurchaseOrdersPage')),
                    },
                    {
                      path: '/purchasing/orders/:id',
                      ...page(() => import('@/features/purchasing/pages/PurchaseOrderPage')),
                    },
                  ]),
                  guarded(Perm.ReportView, [
                    { path: '/reports/:reportKey?', ...page(() => import('@/features/reports/pages/ReportPage')) },
                  ]),
                  {
                    // Settings: every administrative and configurable area; each section keeps its own guard
                    path: '/settings',
                    ...page(() => import('@/features/settings/pages/SettingsLayout')),
                    children: [
                      { index: true, element: <SettingsIndexRedirect /> },
                      guarded(Perm.SettingsManage, [
                        { path: 'general', ...page(() => import('@/features/admin/pages/GeneralSettingsPage')) },
                        { path: 'branding', ...page(() => import('@/features/admin/pages/BrandingPage')) },
                        { path: 'tables', ...page(() => import('@/features/admin/pages/TablesSetupPage')) },
                        {
                          path: 'kitchen-stations',
                          ...page(() => import('@/features/admin/pages/KitchenStationsPage')),
                        },
                        { path: 'taxes', ...page(() => import('@/features/admin/pages/TaxesPage')) },
                        { path: 'discounts', ...page(() => import('@/features/admin/pages/DiscountsPage')) },
                        { path: 'printers', ...page(() => import('@/features/admin/pages/PrintersPage')) },
                        guarded(Perm.OutletSwitch, [
                          { path: 'new-outlet', ...page(() => import('@/features/admin/pages/NewOutletPage')) },
                        ]),
                        { path: 'navigation', ...page(() => import('@/features/settings/pages/NavigationEditorPage')) },
                        { path: 'reports', ...page(() => import('@/features/settings/pages/ReportsEditorPage')) },
                      ]),
                      guarded(Perm.UserManage, [
                        { path: 'users', ...page(() => import('@/features/admin/pages/UsersPage')) },
                        { path: 'roles', ...page(() => import('@/features/admin/pages/RolesPage')) },
                      ]),
                      guarded(Perm.StaffManage, [
                        { path: 'staff', ...page(() => import('@/features/admin/pages/StaffPage')) },
                      ]),
                      guarded(Perm.AuditView, [
                        { path: 'audit-log', ...page(() => import('@/features/admin/pages/AuditLogPage')) },
                      ]),
                      { path: '*', element: <NotFoundPage /> },
                    ],
                  },
                  // old /admin/* bookmarks
                  { path: '/admin/*', element: <AdminRedirect /> },
                  { path: '*', element: <NotFoundPage /> },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
];

export const createRouter = () => createBrowserRouter(routes);
