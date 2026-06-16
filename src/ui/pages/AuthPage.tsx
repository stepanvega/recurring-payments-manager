import React, { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '@/state/auth/AuthContext'
import { AuthScreen, AuthPageShell, authButtonClassName, authInputClassName, authLinkClassName } from '@/ui/layout/AuthScreen'
import { SegmentField } from '@/ui/components/SegmentField'

export function AuthPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { isAuthenticated, loading, signInWithPassword, signUpWithPassword } = useAuth()

  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  if (loading) return <AuthPageShell />
  if (isAuthenticated) return <Navigate to="/billing-items" replace />

  async function onSignIn() {
    setSubmitting(true)
    setError(null)
    setInfo(null)
    const result = await signInWithPassword(email.trim(), password)
    setSubmitting(false)
    if (result.error) {
      setError(result.error)
      return
    }
    navigate('/billing-items', { replace: true })
  }

  async function onSignUp() {
    setSubmitting(true)
    setError(null)
    setInfo(null)
    const result = await signUpWithPassword(email.trim(), password, fullName.trim())
    setSubmitting(false)
    if (result.error) {
      setError(result.error)
      return
    }
    setInfo(t('auth.accountCreatedInfo'))
    setMode('signin')
  }

  const modeOptions = [
    { value: 'signin', label: t('auth.signIn') },
    { value: 'signup', label: t('auth.createAccount') },
  ]

  return (
    <AuthScreen heading={t('auth.signInOrCreateAccount')}>
      <SegmentField
        value={mode}
        onChange={(next) => setMode(next as 'signin' | 'signup')}
        options={modeOptions}
        className="auth-mode-segment mb-4"
        aria-label={t('auth.signInOrCreateAccount')}
      />

      <form
        className="auth-form-body space-y-3"
        onSubmit={(e) => {
          e.preventDefault()
          if (mode === 'signin') {
            void onSignIn()
          } else {
            void onSignUp()
          }
        }}
      >
        <input
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder={t('auth.fullName')}
          className={`${authInputClassName} ${mode === 'signin' ? 'invisible' : ''}`}
          tabIndex={mode === 'signin' ? -1 : 0}
          aria-hidden={mode === 'signin'}
        />
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={t('auth.email')}
          className={authInputClassName}
        />
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={t('auth.password')}
          className={authInputClassName}
        />

        <div className={`text-right ${mode === 'signup' ? 'invisible' : ''}`}>
          <Link to="/auth/forgot-password" className={authLinkClassName} tabIndex={mode === 'signup' ? -1 : 0}>
            {t('auth.forgotPassword')}
          </Link>
        </div>

        {error && <div className="text-xs text-rose-300">{error}</div>}
        {info && <div className="text-xs text-emerald-300">{info}</div>}

        <button type="submit" disabled={submitting} className={authButtonClassName}>
          {submitting
            ? t('common.pleaseWait')
            : mode === 'signin'
              ? t('auth.signIn')
              : t('auth.createAccount')}
        </button>
      </form>
    </AuthScreen>
  )
}
