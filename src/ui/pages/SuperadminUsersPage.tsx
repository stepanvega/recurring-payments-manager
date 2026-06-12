import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { SuperadminSectionNav } from '@/ui/pages/SuperadminSectionNav'
import { useAuth } from '@/state/auth/AuthContext'
import { supabase } from '@/supabaseClient'

type UserRow = {
  id: string
  fullName: string
  emailRaw: string
  role: string
}

export function SuperadminUsersPage() {
  const { t } = useTranslation()
  const { user: currentUser } = useAuth()
  const [rows, setRows] = useState<UserRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [deletingUserId, setDeletingUserId] = useState<string | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const loadUsers = useCallback(async () => {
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
  }, [])

  useEffect(() => {
    void loadUsers()
  }, [loadUsers])

  const userCount = useMemo(() => rows.length, [rows.length])

  const handleDeleteUser = async (target: UserRow) => {
    if (target.id === currentUser?.id) return
    const ok = window.confirm(t('superadmin.deleteUserConfirm'))
    if (!ok) return

    setDeletingUserId(target.id)
    setDeleteError(null)

    const { error: rpcError } = await supabase.rpc('delete_user_cascade', { p_user_id: target.id })

    setDeletingUserId(null)

    if (rpcError) {
      setDeleteError(t('superadmin.deleteUserFailed', { message: rpcError.message }))
      return
    }

    setRows((prev) => prev.filter((r) => r.id !== target.id))
  }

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
            {deleteError && <div className="text-xs text-rose-300">{deleteError}</div>}
          </div>

          <div className="overflow-hidden rounded-2xl ring-1 ring-slate-800/70">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-800">
                <thead className="bg-slate-900/30">
                  <tr className="text-left text-xs font-semibold uppercase tracking-wide text-slate-300">
                    <th className="px-4 py-3">{t('superadmin.colName')}</th>
                    <th className="px-4 py-3">{t('superadmin.colEmail')}</th>
                    <th className="px-4 py-3">{t('superadmin.colRole')}</th>
                    <th className="px-4 py-3">{t('superadmin.colActions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 bg-slate-950/10">
                  {!loading &&
                    !error &&
                    rows.map((u) => {
                      const isSelf = u.id === currentUser?.id
                      const isDeleting = deletingUserId === u.id
                      return (
                        <tr key={u.id} className="text-sm">
                          <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-100">
                            {u.fullName || t('superadmin.unknownUser')}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-slate-300">
                            {u.emailRaw || t('superadmin.notAvailable')}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-slate-300">{u.role}</td>
                          <td className="whitespace-nowrap px-4 py-3">
                            {isSelf ? (
                              <span className="text-xs text-slate-500">{t('superadmin.cannotDeleteSelf')}</span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => void handleDeleteUser(u)}
                                disabled={isDeleting || deletingUserId !== null}
                                className="rounded-lg border border-rose-700/70 px-2.5 py-1 text-xs text-rose-300 hover:bg-rose-500/10 disabled:opacity-50"
                              >
                                {isDeleting ? t('common.deleting') : t('superadmin.deleteUser')}
                              </button>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  {!loading && !error && rows.length === 0 && (
                    <tr>
                      <td className="px-4 py-5 text-sm text-slate-400" colSpan={4}>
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
