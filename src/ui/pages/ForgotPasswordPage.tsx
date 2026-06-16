import React, { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '@/state/auth/AuthContext'
import { AuthScreen, authButtonClassName, authInputClassName, authLinkClassName } from '@/ui/layout/AuthScreen'

const RESEND_COOLDOWN_SECONDS = 60

export function ForgotPasswordPage() {
  const { t } = useTranslation()
  const { loading, isAuthenticated, resetPasswordForEmail } = useAuth()
  const [email, setEmail] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [cooldown, setCooldown] = useState(0)

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = window.setTimeout(() => setCooldown((value) => value - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [cooldown])

  if (loading) return <div className="min-h-dvh bg-slate-950" />
  if (isAuthenticated) return <Navigate to="/dashboard" replace />

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (cooldown > 0) return

    setSubmitting(true)
    setError(null)

    const trimmed = email.trim()
    if (!trimmed) {
      setSubmitting(false)
      setError(t('auth.errorEmailRequired'))
      return
    }

    const { error: resetError } = await resetPasswordForEmail(trimmed)
    setSubmitting(false)

    if (resetError) {
      setError(t('auth.errorResetFailed'))
      return
    }

    setSent(true)
    setCooldown(RESEND_COOLDOWN_SECONDS)
  }

  return (
    <AuthScreen title={t('app.title')} subtitle={t('auth.forgotPasswordTitle')}>
      <p className="mb-4 text-sm text-slate-400">{t('auth.forgotPasswordHint')}</p>

      <form className="space-y-3" onSubmit={handleSubmit}>
        <input
          type="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value)
            setSent(false)
          }}
          placeholder={t('auth.email')}
          className={authInputClassName}
          disabled={submitting}
          autoComplete="email"
        />

        {error && <div className="text-xs text-rose-300">{error}</div>}
        {sent && !error && <div className="text-xs text-emerald-300">{t('auth.resetLinkSent')}</div>}

        <button
          type="submit"
          disabled={submitting || cooldown > 0}
          className={authButtonClassName}
        >
          {submitting
            ? t('common.pleaseWait')
            : cooldown > 0
              ? t('auth.sendResetLinkCooldown', { seconds: cooldown })
              : t('auth.sendResetLink')}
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
