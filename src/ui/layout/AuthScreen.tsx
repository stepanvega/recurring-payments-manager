import React from 'react'
import { useTranslation } from 'react-i18next'

type AuthScreenProps = {
  heading?: string
  description?: string
  children: React.ReactNode
}

export function AuthPageShell({ children }: { children?: React.ReactNode }) {
  return (
    <div className="auth-page-shell">
      <div className="auth-page-bg" aria-hidden="true" />
      <div className="auth-page-content flex min-h-dvh items-center justify-center px-4 py-8 sm:px-6">
        {children}
      </div>
    </div>
  )
}

export function AuthScreen({ heading, description, children }: AuthScreenProps) {
  const { t } = useTranslation()

  return (
    <AuthPageShell>
      <div className="w-full min-w-0 max-w-3xl space-y-6">
        <img
          src="/images/billex-logo-white-color.svg"
          alt="Billex"
          className="mx-auto h-[1.225rem] w-auto max-w-[6.65rem] object-contain sm:h-[1.4rem] sm:max-w-[7.7rem]"
        />

        <div className="auth-glass-card">
          <div className="flex flex-col lg:grid lg:grid-cols-2">
            <div className="auth-brand-panel">
              <blockquote className="auth-brand-quote">
                <span className="auth-brand-quote-mark auth-brand-quote-mark-open" aria-hidden="true">
                  “
                </span>
                <p className="auth-brand-tagline">{t('auth.brandTagline')}</p>
                <footer className="auth-brand-quote-author">
                  <cite>{t('auth.brandTaglineAuthor')}</cite>
                </footer>
                <span className="auth-brand-quote-mark auth-brand-quote-mark-close" aria-hidden="true">
                  ”
                </span>
              </blockquote>
            </div>

            <div className="auth-form-panel">
              {(heading || description) && (
                <div className="mb-5 space-y-1">
                  {heading && <h1 className="text-xl font-semibold">{heading}</h1>}
                  {description && <p className="text-sm text-slate-400">{description}</p>}
                </div>
              )}
              {children}
            </div>
          </div>
        </div>
      </div>
    </AuthPageShell>
  )
}

export const authInputClassName =
  'w-full rounded-xl bg-slate-950/60 px-3 py-2 text-sm text-slate-100 ring-1 ring-slate-800/70 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-slate-600'

export const authButtonClassName =
  'w-full rounded-xl bg-slate-900 px-3 py-2 text-sm font-semibold text-slate-100 ring-1 ring-slate-800/70 transition hover:bg-slate-800 disabled:opacity-60'

export const authLinkClassName = 'text-sm text-slate-400 transition hover:text-slate-200'
