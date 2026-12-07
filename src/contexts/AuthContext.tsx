import { useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { hasPartialSupabaseConfiguration, isSupabaseConfigured, ownerEmail, supabase } from '../lib/supabase'
import { AuthContext, type AuthContextValue } from './authStore'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(isSupabaseConfigured)
  const [authError, setAuthError] = useState<string | null>(null)

  useEffect(() => {
    if (!supabase) {
      return
    }

    let active = true
    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return
      if (error) {
        console.error('Unable to restore the Supabase session', error)
        setAuthError(`Could not restore your sign-in session: ${error.message}`)
      }
      setSession(data.session)
      setLoading(false)
    }).catch((error: unknown) => {
      if (!active) return
      console.error('Unable to connect to Supabase Auth', error)
      setAuthError(error instanceof Error ? `Could not connect to Supabase Auth: ${error.message}` : 'Could not connect to Supabase Auth.')
      setLoading(false)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      setAuthError(null)
      setLoading(false)
    })
    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  const value: AuthContextValue = {
    session,
    loading,
    authError,
    configured: isSupabaseConfigured,
    configurationError: hasPartialSupabaseConfiguration,
    async signIn(userId, password) {
      if (!supabase || !ownerEmail) throw new Error('Supabase login is not configured.')
      if (userId.trim().toLowerCase() !== 'strawberry') throw new Error('Invalid user ID or password.')
      const { error } = await supabase.auth.signInWithPassword({ email: ownerEmail, password })
      if (error) throw error
    },
    async signOut() {
      if (!supabase) return
      const { error } = await supabase.auth.signOut()
      if (error) throw error
    },
    async sendPasswordReset() {
      if (!supabase || !ownerEmail) throw new Error('Configure Supabase before requesting a password reset.')
      const { error } = await supabase.auth.resetPasswordForEmail(ownerEmail, {
        redirectTo: `${window.location.origin}/reset-password`,
      })
      if (error) throw error
    },
    async updatePassword(password) {
      if (!supabase) throw new Error('Configure Supabase before updating the password.')
      const { error } = await supabase.auth.updateUser({ password })
      if (error) throw error
    },
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
