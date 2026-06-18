import React, { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { NavLink, Outlet, useLocation, useNavigate, Link } from 'react-router-dom'
import { Icon } from '@/components/common/Icon'
import { useAuth } from '@/state/auth/AuthContext'
import { HeaderToday } from '@/ui/components/HeaderToday'
import { SurfaceGradient } from '@/ui/components/SurfaceGradient'
import { useElasticNavOffset } from '@/ui/hooks/useElasticNavOffset'

const NAV_ROUTES = [
  { to: '/dashboard', labelKey: 'nav.dashboard', descKey: 'nav.dashboardDesc', iconName: 'dashboard_customize' },
  { to: '/clients', labelKey: 'nav.clients', descKey: 'nav.clientsDesc', iconName: 'corporate_fare' },
  { to: '/billing-items', labelKey: 'nav.billingItems', descKey: 'nav.billingItemsDesc', iconName: 'payments' },
  { to: '/billings', labelKey: 'nav.billings', descKey: 'nav.billingsDesc', iconName: 'receipt_long' },
  { to: '/settings', labelKey: 'nav.settings', descKey: 'nav.settingsDesc', iconName: 'settings' },
] as const

function NavIconFrame({ children, isActive }: { children: React.ReactNode; isActive: boolean }) {
  return (
    <span
      className={[
        'inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-slate-800/60 ring-1 ring-slate-700',
        isActive ? 'text-slate-100' : 'text-slate-300',
      ].join(' ')}
    >
      {children}
    </span>
  )
}

function NavItem({
  to,
  label,
  description,
  iconName,
  end = true,
}: {
  to: string
  label: string
  description: string
  iconName: string
  end?: boolean
}) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        [
          'group flex items-center gap-3 rounded-2xl px-3 py-2.5 transition',
          'hover:bg-slate-800/40 hover:ring-1 hover:ring-slate-700',
          isActive ? 'bg-slate-800/50 ring-1 ring-slate-700' : 'bg-transparent',
        ].join(' ')
      }
    >
      {({ isActive }) => (
        <>
          <NavIconFrame isActive={isActive}>
            <Icon name={iconName} size={22} className="leading-none" />
          </NavIconFrame>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-slate-100">{label}</div>
            <div className="truncate text-xs text-slate-400">{description}</div>
          </div>
        </>
      )}
    </NavLink>
  )
}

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
                <div className="mt-1 truncate text-sm font-semibold text-slate-100">
                  {user?.name}
                  {user?.role ? (
                    <span className="ml-1 text-xs font-medium uppercase tracking-wide text-slate-400">
                      ({user.role})
                    </span>
                  ) : null}
                </div>
                <div className="mt-0.5 truncate text-xs text-slate-400">{user?.email}</div>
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

function MobileMenuAuth({ onAfterAction }: { onAfterAction: () => void }) {
  const { t } = useTranslation()
  const { user, isAuthenticated, signOut } = useAuth()
  const navigate = useNavigate()

  if (!isAuthenticated) {
    return (
      <button
        type="button"
        onClick={() => {
          navigate('/auth')
          onAfterAction()
        }}
        className="flex w-full items-center justify-center rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-slate-100 ring-1 ring-slate-800/70 transition hover:bg-slate-800"
      >
        {t('auth.goToSignIn')}
      </button>
    )
  }

  return (
    <div className="rounded-2xl bg-slate-900/40 p-4 ring-1 ring-slate-800/70">
      <div className="text-xs font-semibold text-slate-400">{t('auth.signedInAs')}</div>
      <div className="mt-1 text-sm font-semibold text-slate-100">
        {user?.name}
        {user?.role ? (
          <span className="ml-1 text-xs font-medium uppercase tracking-wide text-slate-400">({user.role})</span>
        ) : null}
      </div>
      <div className="mt-1 break-all text-xs text-slate-400">{user?.email}</div>
      <button
        type="button"
        onClick={() => {
          void signOut()
          onAfterAction()
        }}
        className="mt-4 flex w-full items-center justify-center rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-100 ring-1 ring-slate-800/70 transition hover:bg-slate-900"
      >
        {t('auth.signOut')}
      </button>
    </div>
  )
}

function AppMobileMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation()
  if (!open) return null

  return (
    <>
      <button
        type="button"
        className="fixed inset-0 z-[60] bg-slate-950/65 backdrop-blur-sm lg:hidden"
        aria-label={t('mobileMenu.closeMenu')}
        onClick={onClose}
      />
      <div
        id="app-mobile-menu"
        role="dialog"
        aria-modal="true"
        aria-label={t('mobileMenu.title')}
        className="fixed inset-y-0 right-0 z-[70] flex w-full max-w-sm flex-col border-l border-slate-800/80 bg-slate-950 shadow-2xl lg:hidden"
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-800/70 px-4 py-3">
          <span className="text-sm font-semibold text-slate-300">{t('mobileMenu.title')}</span>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex size-10 items-center justify-center rounded-xl text-slate-300 ring-1 ring-slate-800/70 transition hover:bg-slate-800/50 hover:text-slate-100"
            aria-label={t('mobileMenu.closeMenu')}
          >
            <Icon name="close" size={24} />
          </button>
        </div>

        <div className="flex flex-1 flex-col gap-6 overflow-y-auto overscroll-contain p-4 pb-8">
          <div>
            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{t('mobileMenu.today')}</div>
            <div className="rounded-2xl bg-slate-900/35 px-4 py-3 ring-1 ring-slate-800/60">
              <HeaderToday className="text-base font-medium text-slate-200" />
            </div>
          </div>

          <div>
            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{t('mobileMenu.account')}</div>
            <MobileMenuAuth onAfterAction={onClose} />
          </div>

          <div>
            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              {t('mobileMenu.navigation')}
            </div>
            <nav className="space-y-2">
              {NAV_ROUTES.map((item) => (
                <NavItem
                  key={item.to}
                  to={item.to}
                  label={t(item.labelKey)}
                  description={t(item.descKey)}
                  iconName={item.iconName}
                />
              ))}
            </nav>
          </div>
        </div>
      </div>
    </>
  )
}

export function AppLayout() {
  const { t } = useTranslation()
  const location = useLocation()
  const navigate = useNavigate()
  const [showDenied, setShowDenied] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const navElasticOffset = useElasticNavOffset()

  useEffect(() => {
    if (!(location.state as { accessDenied?: boolean } | null)?.accessDenied) return
    setShowDenied(true)
    navigate(location.pathname, { replace: true })
  }, [location.pathname, location.state, navigate])

  useEffect(() => {
    if (!showDenied) return
    const timeout = setTimeout(() => setShowDenied(false), 2800)
    return () => clearTimeout(timeout)
  }, [showDenied])

  useEffect(() => {
    setMobileMenuOpen(false)
  }, [location.pathname])

  useEffect(() => {
    if (!mobileMenuOpen) return
    document.documentElement.style.overflow = 'hidden'
    return () => {
      document.documentElement.style.overflow = ''
    }
  }, [mobileMenuOpen])

  useEffect(() => {
    if (!mobileMenuOpen) return
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setMobileMenuOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mobileMenuOpen])

  return (
    <div className="min-h-dvh bg-slate-950 text-slate-100">
      <header className="sticky top-0 z-40 border-b border-slate-800/70 bg-slate-950/80 backdrop-blur">
        <SurfaceGradient />
        <div className="relative flex items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-4">
          <Link to="/dashboard" className="min-w-0 shrink-0">
            <img
              src="/images/billex-logo-white-color.svg"
              alt="Billex"
              className="h-[1.225rem] w-auto max-w-[6.65rem] object-contain object-left sm:h-[1.4rem] sm:max-w-[7.7rem]"
            />
          </Link>
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <div className="hidden items-center gap-3 lg:flex">
              <HeaderToday />
              <AuthDropdown />
            </div>
            <button
              type="button"
              className="inline-flex size-10 items-center justify-center rounded-xl text-slate-200 ring-1 ring-slate-800/70 transition hover:bg-slate-800/40 lg:hidden"
              aria-expanded={mobileMenuOpen}
              aria-controls="app-mobile-menu"
              aria-label={mobileMenuOpen ? t('mobileMenu.closeMenu') : t('mobileMenu.openMenu')}
              onClick={() => setMobileMenuOpen((o) => !o)}
            >
              <Icon name={mobileMenuOpen ? 'close' : 'menu'} size={26} className="leading-none" />
            </button>
          </div>
        </div>
        {showDenied && (
          <div className="relative border-t border-slate-800/70 bg-rose-950/40 px-4 py-2 text-sm text-rose-200 sm:px-6">
            {t('app.accessDenied')}
          </div>
        )}
      </header>

      <AppMobileMenu open={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)} />

      <div className="flex">
        <aside className="relative hidden overflow-hidden border-r border-slate-800/60 lg:sticky lg:top-14 lg:flex lg:h-[calc(100dvh-3.5rem)] lg:w-64 lg:shrink-0 lg:flex-col lg:self-start">
          <SurfaceGradient />
          <nav
            className="relative z-10 space-y-2 px-4 py-6 transition-transform duration-75 ease-out will-change-transform lg:sticky lg:top-6"
            style={{ transform: `translateY(${navElasticOffset}px)` }}
          >
            {NAV_ROUTES.map((item) => (
              <NavItem
                key={item.to}
                to={item.to}
                label={t(item.labelKey)}
                description={t(item.descKey)}
                iconName={item.iconName}
              />
            ))}
          </nav>
        </aside>

        <main className="relative min-w-0 flex-1 px-4 py-5 sm:px-6 sm:py-6">
          <SurfaceGradient />
          <div className="relative">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
