import React from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '@/state/auth/AuthContext'

export function RequireSuperadmin({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, hasRole, loading } = useAuth()

  if (loading) {
    return <div className="min-h-dvh bg-slate-950" />
  }

  if (!isAuthenticated) {
    return <Navigate to="/auth" replace />
  }

  if (!hasRole('superadmin')) {
    return <Navigate to="/billing-items" replace state={{ accessDenied: true }} />
  }

  return <>{children}</>
}

