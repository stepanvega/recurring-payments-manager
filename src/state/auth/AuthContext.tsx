import React, { createContext, useContext, useEffect, useMemo, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '@/supabaseClient'
import { authPersonalSettingsUrl, authResetPasswordUrl } from '@/utils/authRedirect'
import type { AuthUser, Role } from './types'

type AuthContextValue = {
  user: AuthUser | null
  loading: boolean
  isAuthenticated: boolean
  isPasswordRecovery: boolean
  hasRole: (role: Role) => boolean
  signInWithPassword: (email: string, password: string) => Promise<{ error: string | null }>
  signUpWithPassword: (
    email: string,
    password: string,
    fullName?: string,
  ) => Promise<{ error: string | null }>
  resetPasswordForEmail: (email: string) => Promise<{ error: string | null }>
  updatePassword: (password: string) => Promise<{ error: string | null }>
  changePassword: (password: string) => Promise<{ error: string | null }>
  requestEmailChange: (email: string) => Promise<{ error: string | null }>
  signOut: () => Promise<void>
  updateDisplayName: (fullName: string) => Promise<{ error: string | null }>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false)

  async function hydrateFromSession(session: Session | null) {
    if (!session?.user) {
      setUser(null)
      setLoading(false)
      return
    }

    const authUser = session.user
    const { data: profile } = await supabase
      .from('profiles')
      .select('full_name, role, email')
      .eq('id', authUser.id)
      .maybeSingle()

    const authEmail = authUser.email ?? profile?.email ?? ''
    if (authEmail && profile?.email !== authEmail) {
      await supabase.from('profiles').update({ email: authEmail }).eq('id', authUser.id)
    }

    const role = profile?.role === 'superadmin' ? 'superadmin' : 'user'
    const name =
      profile?.full_name?.trim() ||
      authUser.user_metadata?.full_name ||
      authUser.email?.split('@')[0] ||
      'User'

    const pendingEmail = authUser.new_email?.trim() || null

    setUser({
      id: authUser.id,
      email: authEmail,
      pendingEmail,
      name,
      role,
    })
    setLoading(false)
  }

  useEffect(() => {
    void (async () => {
      const { data } = await supabase.auth.getSession()
      await hydrateFromSession(data.session)
    })()

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true)
      }
      void hydrateFromSession(session)
    })

    return () => sub.subscription.unsubscribe()
  }, [])

  const value = useMemo<AuthContextValue>(() => {
    return {
      user,
      loading,
      isAuthenticated: user !== null,
      isPasswordRecovery,
      hasRole: (role: Role) => user?.role === role,
      signInWithPassword: async (email, password) => {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        return { error: error?.message ?? null }
      },
      signUpWithPassword: async (email, password, fullName) => {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: fullName ?? '',
            },
          },
        })

        if (error) return { error: error.message }

        const userId = data.user?.id
        if (!userId) return { error: 'Sign up failed: missing user id.' }

        const { error: profileError } = await supabase.from('profiles').upsert({
          id: userId,
          full_name: fullName?.trim() || email.split('@')[0],
          email: data.user?.email ?? email,
          role: 'user',
        })

        return { error: profileError?.message ?? null }
      },
      resetPasswordForEmail: async (email) => {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: authResetPasswordUrl(),
        })
        return { error: error?.message ?? null }
      },
      updatePassword: async (password) => {
        const { error } = await supabase.auth.updateUser({ password })
        if (error) return { error: error.message }
        setIsPasswordRecovery(false)
        return { error: null }
      },
      changePassword: async (password) => {
        const { error } = await supabase.auth.updateUser({ password })
        return { error: error?.message ?? null }
      },
      requestEmailChange: async (email) => {
        const { error } = await supabase.auth.updateUser(
          { email },
          { emailRedirectTo: authPersonalSettingsUrl() },
        )
        if (error) return { error: error.message }

        const { data } = await supabase.auth.getSession()
        await hydrateFromSession(data.session)
        return { error: null }
      },
      signOut: async () => {
        await supabase.auth.signOut()
        setUser(null)
        setIsPasswordRecovery(false)
      },
      updateDisplayName: async (fullName: string) => {
        if (!user) return { error: 'Not signed in.' }

        const trimmed = fullName.trim()
        if (!trimmed) return { error: 'Name is required.' }

        const { error } = await supabase.from('profiles').update({ full_name: trimmed }).eq('id', user.id)
        if (error) return { error: error.message }

        await supabase.auth.updateUser({ data: { full_name: trimmed } })

        setUser({ ...user, name: trimmed })
        return { error: null }
      },
    }
  }, [user, loading, isPasswordRecovery])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
