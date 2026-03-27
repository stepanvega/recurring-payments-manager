import React from 'react'
import { useTranslation } from 'react-i18next'
import { NavLink } from 'react-router-dom'
import { Icon } from '@/components/common/Icon'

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

export function SuperadminSectionNav() {
  const { t } = useTranslation()
  return (
    <nav className="space-y-2">
      <NavItem
        to="/superadmin/users"
        label={t('superadmin.navUsers')}
        description={t('superadmin.navUsersDesc')}
        iconName="group"
      />
      <NavItem
        to="/superadmin/settings"
        label={t('superadmin.navSettings')}
        description={t('superadmin.navSettingsDesc')}
        iconName="settings"
      />
    </nav>
  )
}
