import React, { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '@/state/auth/AuthContext'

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

  if (loading) return <div className="min-h-dvh bg-slate-950" />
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

  return (
    <div className="min-h-dvh bg-slate-950 px-6 py-10 text-slate-100">
      <div className="mx-auto w-full max-w-md space-y-4">
        <div className="space-y-1 text-center">
          <h1 className="text-xl font-semibold">{t('app.title')}</h1>
          <p className="text-sm text-slate-400">{t('auth.signInToContinue')}</p>
        </div>

        <div className="rounded-2xl bg-slate-900/40 p-5 ring-1 ring-slate-800/70">
          <div className="mb-4 flex gap-2">
            <button
              type="button"
              onClick={() => setMode('signin')}
              className={`flex-1 rounded-xl px-3 py-2 text-sm font-semibold ${
                mode === 'signin'
                  ? 'bg-slate-800 text-slate-100 ring-1 ring-slate-700'
                  : 'text-slate-300 hover:bg-slate-800/40'
              }`}
            >
              {t('auth.signIn')}
            </button>
            <button
              type="button"
              onClick={() => setMode('signup')}
              className={`flex-1 rounded-xl px-3 py-2 text-sm font-semibold ${
                mode === 'signup'
                  ? 'bg-slate-800 text-slate-100 ring-1 ring-slate-700'
                  : 'text-slate-300 hover:bg-slate-800/40'
              }`}
            >
              {t('auth.createAccount')}
            </button>
          </div>

          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault()
              if (mode === 'signin') {
                void onSignIn()
              } else {
                void onSignUp()
              }
            }}
          >
            {mode === 'signup' && (
              <input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={t('auth.fullName')}
                className="w-full rounded-xl bg-slate-950/60 px-3 py-2 text-sm text-slate-100 ring-1 ring-slate-800/70 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-slate-600"
              />
            )}
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t('auth.email')}
              className="w-full rounded-xl bg-slate-950/60 px-3 py-2 text-sm text-slate-100 ring-1 ring-slate-800/70 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-slate-600"
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t('auth.password')}
              className="w-full rounded-xl bg-slate-950/60 px-3 py-2 text-sm text-slate-100 ring-1 ring-slate-800/70 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-slate-600"
            />

            {error && <div className="text-xs text-rose-300">{error}</div>}
            {info && <div className="text-xs text-emerald-300">{info}</div>}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-slate-900 px-3 py-2 text-sm font-semibold text-slate-100 ring-1 ring-slate-800/70 transition hover:bg-slate-800 disabled:opacity-60"
            >
              {submitting
                ? t('common.pleaseWait')
                : mode === 'signin'
                  ? t('auth.signIn')
                  : t('auth.createAccount')}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
