import React from 'react'
import { useTranslation } from 'react-i18next'

type AuthScreenProps = {
  title?: string
  subtitle?: string
  children: React.ReactNode
}

export function AuthScreen({ title, subtitle, children }: AuthScreenProps) {
  const { t } = useTranslation()

  return (
    <div className="min-h-dvh bg-slate-950 px-6 py-10 text-slate-100">
      <div className="mx-auto w-full max-w-md space-y-4">
        <div className="space-y-3 text-center">
          <img
            src="/images/biilex_logo_white.svg"
            alt="Biilex"
            className="mx-auto h-[1.225rem] w-auto max-w-[6.65rem] object-contain sm:h-[1.4rem] sm:max-w-[7.7rem]"
          />
          <div className="space-y-1">
            <h1 className="text-xl font-semibold">{title ?? t('app.title')}</h1>
            {subtitle && <p className="text-sm text-slate-400">{subtitle}</p>}
          </div>
        </div>

        <div className="rounded-2xl bg-slate-900/40 p-5 ring-1 ring-slate-800/70">{children}</div>
      </div>
    </div>
  )
}

export const authInputClassName =
  'w-full rounded-xl bg-slate-950/60 px-3 py-2 text-sm text-slate-100 ring-1 ring-slate-800/70 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-slate-600'

export const authButtonClassName =
  'w-full rounded-xl bg-slate-900 px-3 py-2 text-sm font-semibold text-slate-100 ring-1 ring-slate-800/70 transition hover:bg-slate-800 disabled:opacity-60'

export const authLinkClassName = 'text-sm text-slate-400 transition hover:text-slate-200'
