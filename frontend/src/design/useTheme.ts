import { useCallback, useState } from 'react'

export type ThemeName = 'day' | 'night'
const STORAGE_KEY = 'iranlowo-theme'

function readTheme(): ThemeName {
  if (typeof document === 'undefined') return 'day'
  return document.documentElement.dataset.theme === 'night' ? 'night' : 'day'
}

/** Daylight (default) / Night toggle. Persists a non-personal preference only. */
export function useTheme(): { theme: ThemeName; toggleTheme: () => void } {
  const [theme, setTheme] = useState<ThemeName>(readTheme)

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: ThemeName = prev === 'night' ? 'day' : 'night'
      if (next === 'night') {
        document.documentElement.dataset.theme = 'night'
      } else {
        delete document.documentElement.dataset.theme
      }
      try {
        localStorage.setItem(STORAGE_KEY, next)
      } catch {
        // storage unavailable (private mode) — preference just won't persist
      }
      return next
    })
  }, [])

  return { theme, toggleTheme }
}
