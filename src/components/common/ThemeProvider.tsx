'use client'

import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { MotionConfig } from 'framer-motion'

type Theme = 'dark' | 'light'

interface ThemeContextValue {
  theme: Theme
  toggleTheme: () => void
  isDark: boolean
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'dark',
  toggleTheme: () => {},
  isDark: true,
})

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>('dark')

  // The inline script in layout.tsx has already put the saved theme on <html>
  // before first paint; mirror it into React state.
  useEffect(() => {
    if (document.documentElement.classList.contains('light')) setTheme('light')
  }, [])

  const toggleTheme = useCallback(() => {
    const root = document.documentElement
    const next: Theme = root.classList.contains('light') ? 'dark' : 'light'
    root.classList.remove('dark', 'light')
    root.classList.add(next)
    try {
      localStorage.setItem('bureau-theme', next)
    } catch {
      // Storage blocked (private mode): the theme still applies for this visit
    }
    setTheme(next)
  }, [])

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, isDark: theme === 'dark' }}>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </ThemeContext.Provider>
  )
}

export function useTheme() {
  return useContext(ThemeContext)
}
