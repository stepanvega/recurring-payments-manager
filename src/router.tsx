import React from 'react'
import { createBrowserRouter, Navigate } from 'react-router-dom'
import { AppLayout } from '@/ui/layout/AppLayout'
import { OverviewPage } from '@/ui/pages/OverviewPage'
import { CreatePaymentPage } from '@/ui/pages/CreatePaymentPage'
import { EditPaymentPage } from '@/ui/pages/EditPaymentPage'
import { DashboardPage } from '@/ui/pages/DashboardPage'
import { NotFoundPage } from '@/ui/pages/NotFoundPage'
import { ClientsPage } from '@/ui/pages/ClientsPage'
import { SettingsPage } from '@/ui/pages/SettingsPage'
import { BillingsPage } from '@/ui/pages/BillingsPage'
import { CreateBillingPage } from '@/ui/pages/CreateBillingPage'
import { EditBillingPage } from '@/ui/pages/EditBillingPage'
import { SuperadminLayout } from '@/ui/layout/SuperadminLayout'
import { SuperadminUsersPage } from '@/ui/pages/SuperadminUsersPage'
import { SuperadminSettingsPage } from '@/ui/pages/SuperadminSettingsPage'
import { AuthPage } from '@/ui/pages/AuthPage'
import { RequireAuth } from '@/ui/routing/RequireAuth'
import { RequireSuperadmin } from '@/ui/routing/RequireSuperadmin'

export const router = createBrowserRouter([
  { path: '/auth', element: <AuthPage /> },
  {
    path: '/',
    element: (
      <RequireAuth>
        <AppLayout />
      </RequireAuth>
    ),
    children: [
      { index: true, element: <Navigate to="/dashboard" replace /> },
      { path: 'dashboard', element: <DashboardPage /> },
      { path: 'payments', element: <OverviewPage /> },
      { path: 'payments/new', element: <CreatePaymentPage /> },
      { path: 'payments/:id/edit', element: <EditPaymentPage /> },
      { path: 'clients', element: <ClientsPage /> },
      { path: 'billings', element: <BillingsPage /> },
      { path: 'billings/new', element: <CreateBillingPage /> },
      { path: 'billings/:id/edit', element: <EditBillingPage /> },
      { path: 'settings', element: <SettingsPage /> },
    ],
  },
  {
    path: '/superadmin',
    element: (
      <RequireSuperadmin>
        <SuperadminLayout />
      </RequireSuperadmin>
    ),
    children: [
      { index: true, element: <Navigate to="/superadmin/settings" replace /> },
      { path: 'settings', element: <SuperadminSettingsPage /> },
      { path: 'users', element: <SuperadminUsersPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
])

