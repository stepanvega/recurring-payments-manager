import React from 'react'
import { Navigate } from 'react-router-dom'
import type { Role } from '@/state/auth/types'
import { useAuth } from '@/state/auth/AuthContext'

export function RequireRole({ role, children }: { role: Role; children: React.ReactNode }) {
  const { hasRole } = useAuth()

  if (!hasRole(role)) {
    return <Navigate to="/billing-items" replace />
  }

  return <>{children}</>
}

