import React from 'react'
import { createBrowserRouter, Navigate, useParams } from 'react-router-dom'
import { AppLayout } from '@/ui/layout/AppLayout'
import { BillingItemsPage } from '@/ui/pages/BillingItemsPage'
import { CreateBillingItemPage } from '@/ui/pages/CreateBillingItemPage'
import { EditBillingItemPage } from '@/ui/pages/EditBillingItemPage'
import { DashboardPage } from '@/ui/pages/DashboardPage'
import { NotFoundPage } from '@/ui/pages/NotFoundPage'
import { ClientsPage } from '@/ui/pages/ClientsPage'
import { SettingsLayout } from '@/ui/layout/SettingsLayout'
import { PersonalSettingsPage } from '@/ui/pages/settings/PersonalSettingsPage'
import { IntegrationsSettingsPage } from '@/ui/pages/settings/IntegrationsSettingsPage'
import { IntegrationDetailPage } from '@/ui/pages/settings/IntegrationDetailPage'
import { BillingsSettingsPage } from '@/ui/pages/settings/BillingsSettingsPage'
import { BillingsPage } from '@/ui/pages/BillingsPage'
import { CreateBillingPage } from '@/ui/pages/CreateBillingPage'
import { EditBillingPage } from '@/ui/pages/EditBillingPage'
import { SuperadminLayout } from '@/ui/layout/SuperadminLayout'
import { SuperadminUsersPage } from '@/ui/pages/SuperadminUsersPage'
import { SuperadminSettingsPage } from '@/ui/pages/SuperadminSettingsPage'
import { AuthPage } from '@/ui/pages/AuthPage'
import { ForgotPasswordPage } from '@/ui/pages/ForgotPasswordPage'
import { ResetPasswordPage } from '@/ui/pages/ResetPasswordPage'
import { RequireAuth } from '@/ui/routing/RequireAuth'
import { RequireSuperadmin } from '@/ui/routing/RequireSuperadmin'

function RedirectPaymentEdit() {
  const { id } = useParams<{ id: string }>()
  return <Navigate to={`/billing-items/${id}/edit`} replace />
}

export const router = createBrowserRouter([
  { path: '/auth', element: <AuthPage /> },
  { path: '/auth/forgot-password', element: <ForgotPasswordPage /> },
  { path: '/auth/reset-password', element: <ResetPasswordPage /> },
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
      { path: 'payments', element: <Navigate to="/billing-items" replace /> },
      { path: 'payments/new', element: <Navigate to="/billing-items/new" replace /> },
      { path: 'payments/:id/edit', element: <RedirectPaymentEdit /> },
      { path: 'billing-items', element: <BillingItemsPage /> },
      { path: 'billing-items/new', element: <CreateBillingItemPage /> },
      { path: 'billing-items/:id/edit', element: <EditBillingItemPage /> },
      { path: 'clients', element: <ClientsPage /> },
      { path: 'billings', element: <BillingsPage /> },
      { path: 'billings/new', element: <CreateBillingPage /> },
      { path: 'billings/:id/edit', element: <EditBillingPage /> },
      {
        path: 'settings',
        element: <SettingsLayout />,
        children: [
          { index: true, element: <Navigate to="personal" replace /> },
          { path: 'personal', element: <PersonalSettingsPage /> },
          { path: 'billings', element: <BillingsSettingsPage /> },
          { path: 'integrations', element: <IntegrationsSettingsPage /> },
          { path: 'integrations/:slug', element: <IntegrationDetailPage /> },
        ],
      },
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
