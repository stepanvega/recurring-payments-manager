import React from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '@/state/auth/AuthContext'

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated, loading } = useAuth()

  if (loading) {
    return <div className="min-h-dvh bg-slate-950" />
  }

  if (!isAuthenticated) {
    return <Navigate to="/auth" replace />
  }

  if (user?.role === 'superadmin') {
    return <Navigate to="/superadmin/settings" replace />
  }

  return <>{children}</>
}

