import React, { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '@/state/auth/AuthContext'
import { AuthScreen, authButtonClassName, authInputClassName, authLinkClassName } from '@/ui/layout/AuthScreen'

export function ResetPasswordPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { loading, isAuthenticated, isPasswordRecovery, updatePassword } = useAuth()
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (loading) return
    const timer = window.setTimeout(() => setReady(true), 100)
    return () => window.clearTimeout(timer)
  }, [loading])

  if (loading || !ready) return <div className="min-h-dvh bg-slate-950" />

  if (isAuthenticated && !isPasswordRecovery) {
    return <Navigate to="/dashboard" replace />
  }

  if (!isPasswordRecovery) {
    return (
      <AuthScreen title={t('app.title')} subtitle={t('auth.resetPasswordTitle')}>
        <p className="text-sm text-rose-300">{t('auth.errorInvalidRecoveryLink')}</p>
        <div className="mt-4 text-center">
          <Link to="/auth/forgot-password" className={authLinkClassName}>
            {t('auth.forgotPassword')}
          </Link>
        </div>
      </AuthScreen>
    )
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    if (password !== confirmPassword) {
      setError(t('auth.errorPasswordMismatch'))
      return
    }

    if (!password.trim()) {
      setError(t('auth.errorPasswordRequired'))
      return
    }

    setSubmitting(true)
    const { error: updateError } = await updatePassword(password)
    setSubmitting(false)

    if (updateError) {
      setError(t('auth.errorResetFailed'))
      return
    }

    navigate('/dashboard', { replace: true })
  }

  return (
    <AuthScreen title={t('app.title')} subtitle={t('auth.resetPasswordTitle')}>
      <form className="space-y-3" onSubmit={handleSubmit}>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={t('auth.newPassword')}
          className={authInputClassName}
          disabled={submitting}
          autoComplete="new-password"
        />
        <input
          type="password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder={t('auth.confirmPassword')}
          className={authInputClassName}
          disabled={submitting}
          autoComplete="new-password"
        />

        {error && <div className="text-xs text-rose-300">{error}</div>}

        <button type="submit" disabled={submitting} className={authButtonClassName}>
          {submitting ? t('common.pleaseWait') : t('auth.saveNewPassword')}
        </button>
      </form>

      <div className="mt-4 text-center">
        <Link to="/auth" className={authLinkClassName}>
          {t('auth.backToSignIn')}
        </Link>
      </div>
    </AuthScreen>
  )
}
