import React, { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '@/state/auth/AuthContext'
import { HeaderToday } from '@/ui/components/HeaderToday'
import { SurfaceGradient } from '@/ui/components/SurfaceGradient'

function ChevronDown() {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className="size-4 text-slate-300" aria-hidden="true">
      <path
        fillRule="evenodd"
        d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 10.94l3.71-3.71a.75.75 0 1 1 1.08 1.04l-4.25 4.25a.75.75 0 0 1-1.06 0L5.21 8.27a.75.75 0 0 1 .02-1.06Z"
        clipRule="evenodd"
      />
    </svg>
  )
}

function AuthDropdown() {
  const { t } = useTranslation()
  const { user, isAuthenticated, signOut } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    function onDocMouseDown(e: MouseEvent) {
      const el = rootRef.current
      if (!el) return
      if (e.target instanceof Node && !el.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', onDocMouseDown)
    return () => document.removeEventListener('mousedown', onDocMouseDown)
  }, [])

  const buttonLabel = isAuthenticated ? user?.name : t('auth.signIn')

  return (
    <div ref={rootRef} className="relative z-50">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-2 rounded-xl bg-slate-900/50 px-3 py-2 text-sm font-semibold ring-1 ring-slate-800 transition hover:bg-slate-900/70"
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <span className="max-w-[220px] truncate text-slate-100">{buttonLabel}</span>
        <ChevronDown />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 w-80 rounded-2xl bg-slate-950 p-2 ring-1 ring-slate-800/70 shadow-xl"
        >
          {!isAuthenticated ? (
            <button
              type="button"
              onClick={() => {
                navigate('/auth')
                setOpen(false)
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-3 py-2 text-sm font-semibold text-slate-100 transition hover:bg-slate-800"
              role="menuitem"
            >
              {t('auth.goToSignIn')}
            </button>
          ) : (
            <>
              <div className="px-3 py-2">
                <div className="text-xs font-semibold text-slate-400">{t('auth.signedInAs')}</div>
                <div className="mt-1 truncate text-sm font-semibold text-slate-100">{user?.name}</div>
                <div className="mt-0.5 truncate text-xs text-slate-400">{user?.email}</div>
                <div className="mt-0.5 text-xs text-slate-400">{user?.role}</div>
              </div>
              <div className="my-1 h-px bg-slate-800" />
              <button
                type="button"
                onClick={() => {
                  void signOut()
                  setOpen(false)
                }}
                className="flex w-full items-center justify-center rounded-xl px-3 py-2 text-sm font-semibold text-slate-100 ring-1 ring-slate-800/70 transition hover:bg-slate-900"
                role="menuitem"
              >
                {t('auth.signOut')}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  )
}

export function SuperadminLayout() {
  const { t } = useTranslation()

  return (
    <div className="min-h-dvh bg-slate-950 text-slate-100">
      <header className="sticky top-0 z-40 border-b border-slate-800/70 bg-slate-950/80 backdrop-blur">
        <SurfaceGradient />
        <div className="relative flex items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-4">
          <div className="truncate text-sm font-semibold tracking-wide text-slate-200">{t('superadmin.layoutTitle')}</div>
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <HeaderToday />
            <AuthDropdown />
          </div>
        </div>
      </header>

      <main className="relative w-full">
        <SurfaceGradient />
        <div className="relative">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
