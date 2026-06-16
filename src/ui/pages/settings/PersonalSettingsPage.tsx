import React, { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/state/auth/AuthContext'
import { authLinkClassName } from '@/ui/layout/AuthScreen'
import { SectionHeading } from '@/ui/components/SectionHeading'

const settingsCardClassName =
  'surface-bordered rounded-2xl border border-slate-800/80 bg-slate-900/25 p-5 ring-1 ring-slate-800/60 sm:p-6'

const PASSWORD_MASK = '••••••••'

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

export function PersonalSettingsPage() {
  const { t } = useTranslation()
  const { user, updateDisplayName, requestEmailChange, changePassword } = useAuth()

  const [editingName, setEditingName] = useState(false)
  const [fullName, setFullName] = useState('')
  const [nameSaving, setNameSaving] = useState(false)
  const [nameError, setNameError] = useState<string | null>(null)
  const [nameSaved, setNameSaved] = useState(false)

  const [editingEmail, setEditingEmail] = useState(false)
  const [newEmail, setNewEmail] = useState('')
  const [emailSaving, setEmailSaving] = useState(false)
  const [emailError, setEmailError] = useState<string | null>(null)
  const [emailSent, setEmailSent] = useState(false)

  const [editingPassword, setEditingPassword] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordSaving, setPasswordSaving] = useState(false)
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [passwordSaved, setPasswordSaved] = useState(false)

  useEffect(() => {
    setFullName(user?.name ?? '')
  }, [user?.name])

  if (!user) return null

  const handleNameSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setNameError(null)
    setNameSaved(false)

    const trimmed = fullName.trim()
    if (!trimmed) {
      setNameError(t('settingsPage.errorNameRequired'))
      return
    }

    if (trimmed === user.name) {
      setNameSaved(true)
      setEditingName(false)
      return
    }

    setNameSaving(true)
    const { error: saveError } = await updateDisplayName(trimmed)
    setNameSaving(false)

    if (saveError) {
      setNameError(t('settingsPage.errorSaveFailed'))
      return
    }

    setNameSaved(true)
    setEditingName(false)
  }

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setEmailError(null)
    setEmailSent(false)

    const trimmed = newEmail.trim()
    if (!trimmed || !isValidEmail(trimmed)) {
      setEmailError(t('settingsPage.errorEmailInvalid'))
      return
    }

    if (trimmed.toLowerCase() === user.email.toLowerCase()) {
      setEmailError(t('settingsPage.errorEmailSame'))
      return
    }

    setEmailSaving(true)
    const { error: changeError } = await requestEmailChange(trimmed)
    setEmailSaving(false)

    if (changeError) {
      setEmailError(t('settingsPage.errorEmailChangeFailed'))
      return
    }

    setEmailSent(true)
    setNewEmail('')
    setEditingEmail(false)
  }

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setPasswordError(null)
    setPasswordSaved(false)

    if (!newPassword.trim()) {
      setPasswordError(t('settingsPage.errorPasswordRequired'))
      return
    }

    if (newPassword !== confirmPassword) {
      setPasswordError(t('settingsPage.errorPasswordMismatch'))
      return
    }

    setPasswordSaving(true)
    const { error: changeError } = await changePassword(newPassword)
    setPasswordSaving(false)

    if (changeError) {
      setPasswordError(t('settingsPage.errorPasswordChangeFailed'))
      return
    }

    setPasswordSaved(true)
    setNewPassword('')
    setConfirmPassword('')
    setEditingPassword(false)
  }

  const cancelNameEdit = () => {
    setEditingName(false)
    setFullName(user.name)
    setNameError(null)
  }

  const cancelEmailEdit = () => {
    setEditingEmail(false)
    setNewEmail('')
    setEmailError(null)
  }

  const cancelPasswordEdit = () => {
    setEditingPassword(false)
    setNewPassword('')
    setConfirmPassword('')
    setPasswordError(null)
  }

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <SectionHeading label={t('settingsPage.sectionPersonal')} />
        <form onSubmit={handleNameSubmit} className={settingsCardClassName}>
          <div className="grid max-w-xl grid-cols-1 gap-4">
            <div>
              <label htmlFor="settings-full-name" className="mb-1.5 block text-sm font-medium text-slate-300">
                {t('settingsPage.fullName')}
              </label>
              <input
                id="settings-full-name"
                type="text"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value)
                  setNameSaved(false)
                }}
                placeholder={t('settingsPage.fullNamePlaceholder')}
                className="form-input"
                disabled={!editingName || nameSaving}
                autoComplete="name"
              />
              {!editingName && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingName(true)
                    setNameError(null)
                    setNameSaved(false)
                  }}
                  className={`mt-2 ${authLinkClassName}`}
                >
                  {t('settingsPage.changeFullName')}
                </button>
              )}
            </div>
          </div>

          {nameError && (
            <div className="mt-4 rounded-xl bg-red-500/10 px-4 py-2 text-sm text-red-300 ring-1 ring-red-500/30">
              {nameError}
            </div>
          )}
          {nameSaved && !nameError && (
            <div className="mt-4 rounded-xl bg-emerald-500/10 px-4 py-2 text-sm text-emerald-300 ring-1 ring-emerald-500/30">
              {t('settingsPage.nameSaved')}
            </div>
          )}

          {editingName && (
            <div className="mt-5 flex items-center justify-end gap-4">
              <button type="button" onClick={cancelNameEdit} disabled={nameSaving} className={authLinkClassName}>
                {t('common.cancel')}
              </button>
              <button type="submit" disabled={nameSaving} className="btn-primary-gold">
                {nameSaving ? t('common.saving') : t('settingsPage.saveName')}
              </button>
            </div>
          )}
        </form>
      </section>

      <section className="space-y-3">
        <SectionHeading label={t('settingsPage.sectionEmail')} />
        <form onSubmit={handleEmailSubmit} className={settingsCardClassName}>
          <div className="grid max-w-xl grid-cols-1 gap-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-300">
                {t('settingsPage.currentEmail')}
              </label>
              <div className="form-readonly">{user.email}</div>
              {!editingEmail && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingEmail(true)
                    setEmailError(null)
                    setEmailSent(false)
                  }}
                  className={`mt-2 ${authLinkClassName}`}
                >
                  {t('settingsPage.changeEmail')}
                </button>
              )}
            </div>

            {user.pendingEmail && (
              <div className="rounded-xl bg-sky-500/10 px-4 py-2 text-sm text-sky-300 ring-1 ring-sky-500/30">
                {t('settingsPage.emailPendingConfirmation', { email: user.pendingEmail })}
              </div>
            )}

            {editingEmail && (
              <div>
                <label htmlFor="settings-new-email" className="mb-1.5 block text-sm font-medium text-slate-300">
                  {t('settingsPage.newEmail')}
                </label>
                <input
                  id="settings-new-email"
                  type="email"
                  value={newEmail}
                  onChange={(e) => {
                    setNewEmail(e.target.value)
                    setEmailSent(false)
                  }}
                  placeholder={t('auth.email')}
                  className="form-input"
                  disabled={emailSaving}
                  autoComplete="email"
                />
              </div>
            )}
          </div>

          {emailError && (
            <div className="mt-4 rounded-xl bg-red-500/10 px-4 py-2 text-sm text-red-300 ring-1 ring-red-500/30">
              {emailError}
            </div>
          )}
          {emailSent && !emailError && (
            <div className="mt-4 rounded-xl bg-emerald-500/10 px-4 py-2 text-sm text-emerald-300 ring-1 ring-emerald-500/30">
              {t('settingsPage.emailVerificationSent')}
            </div>
          )}

          {editingEmail && (
            <div className="mt-5 flex items-center justify-end gap-4">
              <button type="button" onClick={cancelEmailEdit} disabled={emailSaving} className={authLinkClassName}>
                {t('common.cancel')}
              </button>
              <button type="submit" disabled={emailSaving} className="btn-primary-gold">
                {emailSaving ? t('common.saving') : t('settingsPage.saveAndSendEmailVerification')}
              </button>
            </div>
          )}
        </form>
      </section>

      <section className="space-y-3">
        <SectionHeading label={t('settingsPage.sectionPassword')} />
        <form onSubmit={handlePasswordSubmit} className={settingsCardClassName}>
          <div className="grid max-w-xl grid-cols-1 gap-4">
            <div>
              <label htmlFor="settings-current-password" className="mb-1.5 block text-sm font-medium text-slate-300">
                {t('settingsPage.currentPassword')}
              </label>
              <input
                id="settings-current-password"
                type="password"
                value={PASSWORD_MASK}
                readOnly
                disabled
                className="form-input"
                autoComplete="off"
              />
              {!editingPassword && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingPassword(true)
                    setPasswordError(null)
                    setPasswordSaved(false)
                  }}
                  className={`mt-2 ${authLinkClassName}`}
                >
                  {t('settingsPage.changePassword')}
                </button>
              )}
            </div>

            {editingPassword && (
              <>
                <div>
                  <label htmlFor="settings-new-password" className="mb-1.5 block text-sm font-medium text-slate-300">
                    {t('settingsPage.newPassword')}
                  </label>
                  <input
                    id="settings-new-password"
                    type="password"
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value)
                      setPasswordSaved(false)
                    }}
                    className="form-input"
                    disabled={passwordSaving}
                    autoComplete="new-password"
                  />
                </div>
                <div>
                  <label htmlFor="settings-confirm-password" className="mb-1.5 block text-sm font-medium text-slate-300">
                    {t('settingsPage.confirmPassword')}
                  </label>
                  <input
                    id="settings-confirm-password"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value)
                      setPasswordSaved(false)
                    }}
                    className="form-input"
                    disabled={passwordSaving}
                    autoComplete="new-password"
                  />
                </div>
              </>
            )}
          </div>

          {passwordError && (
            <div className="mt-4 rounded-xl bg-red-500/10 px-4 py-2 text-sm text-red-300 ring-1 ring-red-500/30">
              {passwordError}
            </div>
          )}
          {passwordSaved && !passwordError && (
            <div className="mt-4 rounded-xl bg-emerald-500/10 px-4 py-2 text-sm text-emerald-300 ring-1 ring-emerald-500/30">
              {t('settingsPage.passwordSaved')}
            </div>
          )}

          {editingPassword && (
            <div className="mt-5 flex items-center justify-end gap-4">
              <button type="button" onClick={cancelPasswordEdit} disabled={passwordSaving} className={authLinkClassName}>
                {t('common.cancel')}
              </button>
              <button type="submit" disabled={passwordSaving} className="btn-primary-gold">
                {passwordSaving ? t('common.saving') : t('settingsPage.savePassword')}
              </button>
            </div>
          )}
        </form>
      </section>
    </div>
  )
}
