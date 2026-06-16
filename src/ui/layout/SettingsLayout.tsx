import React from 'react'
import { useTranslation } from 'react-i18next'
import { NavLink, Outlet } from 'react-router-dom'

const SETTINGS_TABS = [
  { to: '/settings/personal', labelKey: 'settingsPage.tabPersonal', end: true },
  { to: '/settings/billings', labelKey: 'settingsPage.tabBillings', end: true },
  { to: '/settings/integrations', labelKey: 'settingsPage.tabIntegrations', end: false },
] as const

export function SettingsLayout() {
  const { t } = useTranslation()

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-lg font-semibold text-slate-100">{t('settingsPage.title')}</h1>
        <p className="mt-1 text-sm text-slate-400">{t('settingsPage.subtitle')}</p>
      </header>

      <nav className="form-segment max-w-xl" aria-label={t('settingsPage.title')}>
        {SETTINGS_TABS.map((tab, index) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.end}
            className={({ isActive }) =>
              [
                'form-segment-option',
                isActive ? 'form-segment-option-active' : '',
                index === 0 ? 'rounded-l-xl' : '',
                index === SETTINGS_TABS.length - 1 ? 'rounded-r-xl' : '',
              ]
                .filter(Boolean)
                .join(' ')
            }
          >
            {t(tab.labelKey)}
          </NavLink>
        ))}
      </nav>

      <Outlet />
    </div>
  )
}
