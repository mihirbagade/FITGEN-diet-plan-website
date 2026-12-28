import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { supabase, isSupabaseConfigured } from '../lib/supabase.js'
import { requestEmail } from '../lib/email.js'

const AuthContext = createContext(null)

// Pulls display data from the Google identity that Supabase stores in user_metadata.
function googleInfo(user) {
  const m = user?.user_metadata ?? {}
  return {
    name: m.full_name || m.name || '',
    avatar: m.avatar_url || m.picture || '',
    email: user?.email || m.email || '',
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(isSupabaseConfigured)
  const [profile, setProfile] = useState(null)

  // Restore the session and subscribe to auth changes (login, logout, token refresh).
  useEffect(() => {
    if (!supabase) return undefined
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next))
    return () => data.subscription.unsubscribe()
  }, [])

  const user = session?.user ?? null
  const userId = user?.id

  // Create the profile on first login; on later logins refresh only email + avatar so
  // a name the user edits themselves is never overwritten by their Google name.
  useEffect(() => {
    if (!supabase || !userId) return undefined
    let cancelled = false
    const g = googleInfo(user)
    ;(async () => {
      const { data: existing, error: readErr } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle()
      if (readErr) { console.warn('Profile could not be loaded.'); return }
      let row = existing
      if (!existing) {
        const { data, error } = await supabase
          .from('profiles')
          .insert({ id: userId, full_name: g.name || null, email: g.email || null, avatar_url: g.avatar || null })
          .select()
          .single()
        if (error) { console.warn('Profile could not be created.'); return }
        row = data
      } else if (existing.email !== g.email || (g.avatar && existing.avatar_url !== g.avatar)) {
        const { data } = await supabase
          .from('profiles')
          .update({ email: g.email || existing.email, avatar_url: g.avatar || existing.avatar_url })
          .eq('id', userId)
          .select()
          .single()
        if (data) row = data
      }
      if (!cancelled) setProfile(row)

      // Welcome email: the server sends it only once per user (duplicate-proof). We ask once per browser session,
      // so an attempt that failed earlier is retried next time. Failures are silent.
      if (!cancelled) {
        const flag = `fitgen_welcome_checked_${userId}`
        let checked = false
        try { checked = sessionStorage.getItem(flag) === '1' } catch { /* storage unavailable */ }
        if (!checked) {
          requestEmail('welcome').then((r) => { if (r) { try { sessionStorage.setItem(flag, '1') } catch { /* ignore */ } } })
        }
      }
    })()
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-run only when the signed-in user changes
  }, [userId])

  const signInWithGoogle = useCallback(async () => {
    if (!supabase) return { error: new Error('Supabase is not configured.') }
    return supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    })
  }, [])

  const signOut = useCallback(async () => {
    if (!supabase) return
    await supabase.auth.signOut()
    setProfile(null)
  }, [])

  // Persist the chosen theme to the user's profile (best effort; local storage remains the source on this device).
  const saveThemePreference = useCallback(async (theme) => {
    if (!supabase || !userId) return
    const { error } = await supabase.from('profiles').update({ theme_preference: theme }).eq('id', userId)
    if (!error) setProfile((p) => (p ? { ...p, theme_preference: theme } : p))
  }, [userId])

  // Update the signed-in user's own profile row (RLS limits this to their own row).
  const updateProfile = useCallback(async (patch) => {
    if (!supabase || !userId) return { error: new Error('Not signed in.') }
    const { data, error } = await supabase.from('profiles').update(patch).eq('id', userId).select().single()
    if (!error && data) setProfile(data)
    return { error }
  }, [userId])

  const value = useMemo(() => {
    const g = googleInfo(user)
    const displayName = profile?.full_name || g.name || (g.email ? g.email.split('@')[0] : '') || 'there'
    return {
      session,
      user,
      loading,
      profile: user ? profile : null,
      displayName,
      email: profile?.email || g.email,
      avatarUrl: profile?.avatar_url || g.avatar || '',
      signInWithGoogle,
      signOut,
      saveThemePreference,
      updateProfile,
    }
  }, [session, user, loading, profile, signInWithGoogle, signOut, saveThemePreference, updateProfile])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
