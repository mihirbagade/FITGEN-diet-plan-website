import { useEffect, useRef } from 'react'
import { useAuth } from '../context/AuthContext.jsx'
import { useTheme } from '../context/ThemeContext.jsx'

// On login, adopt the theme saved on the user's profile (or save the current one if none yet).
export default function ThemeSync() {
  const { profile, saveThemePreference } = useAuth()
  const { theme, setTheme } = useTheme()
  const appliedFor = useRef(null)

  useEffect(() => {
    if (!profile || appliedFor.current === profile.id) return
    appliedFor.current = profile.id
    if (profile.theme_preference) {
      setTheme(profile.theme_preference)
    } else {
      saveThemePreference(theme)
    }
  }, [profile, theme, setTheme, saveThemePreference])

  return null
}
