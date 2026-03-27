import React, { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { SuperadminSectionNav } from '@/ui/pages/SuperadminSectionNav'
import { supabase } from '@/supabaseClient'

type UserRow = {
  id: string
  fullName: string
  emailRaw: string
  role: string
}

export function SuperadminUsersPage() {
  const { t } = useTranslation()
  const [rows, setRows] = useState<UserRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function loadUsers() {
      setLoading(true)
      setError(null)

      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('id, full_name, email, role')

      if (profilesError) {
        setError(profilesError.message)
        setRows([])
        setLoading(false)
        return
      }

      const merged: UserRow[] = (profiles ?? []).map((profile) => {
        const id = profile.id
        const fullName = profile.full_name?.trim() ?? ''
        const emailRaw = profile.email?.trim() ?? ''
        const role = profile.role?.trim() || 'user'
        return { id, fullName, emailRaw, role }
      })

      setRows(merged)
      setLoading(false)
    }

    void loadUsers()
  }, [])

  const userCount = useMemo(() => rows.length, [rows.length])

  return (
    <div className="flex">
      <aside className="w-64 shrink-0 border-r border-slate-800/60 px-4 py-6">
        <SuperadminSectionNav />
      </aside>

      <div className="flex-1 px-6 py-6">
        <div className="space-y-4">
          <div className="space-y-1">
            <div className="text-sm font-semibold text-slate-100">{t('superadmin.usersTitle')}</div>
            <div className="text-sm text-slate-400">{t('superadmin.usersHint')}</div>
            {!loading && !error && <div className="text-xs text-slate-500">{t('superadmin.usersTotal', { count: userCount })}</div>}
            {loading && <div className="text-xs text-slate-500">{t('superadmin.usersLoading')}</div>}
            {error && <div className="text-xs text-rose-300">{t('superadmin.usersLoadFailed', { message: error })}</div>}
          </div>

          <div className="overflow-hidden rounded-2xl ring-1 ring-slate-800/70">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-800">
                <thead className="bg-slate-900/30">
                  <tr className="text-left text-xs font-semibold uppercase tracking-wide text-slate-300">
                    <th className="px-4 py-3">{t('superadmin.colName')}</th>
                    <th className="px-4 py-3">{t('superadmin.colEmail')}</th>
                    <th className="px-4 py-3">{t('superadmin.colRole')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 bg-slate-950/10">
                  {!loading &&
                    !error &&
                    rows.map((u) => (
                      <tr key={u.id} className="text-sm">
                        <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-100">
                          {u.fullName || t('superadmin.unknownUser')}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-300">
                          {u.emailRaw || t('superadmin.notAvailable')}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-300">{u.role}</td>
                      </tr>
                    ))}
                  {!loading && !error && rows.length === 0 && (
                    <tr>
                      <td className="px-4 py-5 text-sm text-slate-400" colSpan={3}>
                        {t('superadmin.noUsers')}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
