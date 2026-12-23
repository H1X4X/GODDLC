import { useSyncExternalStore } from 'react'

import { pushState } from './cloudState'

// Theme preference is stored locally and synced to D1, then applied to <html>
// with the .dark class. "system" follows the OS colour scheme live.

export type ThemeMode = 'light' | 'dark' | 'system'

const STORAGE_KEY = 'goddlc-theme'
const THEME_COLORS = { light: '#f6f6fa', dark: '#0f0f18' } as const

function readStored(): ThemeMode {
  if (typeof window === 'undefined') return 'system'
  try {
    const value = window.localStorage.getItem(STORAGE_KEY)
    return value === 'light' || value === 'dark' || value === 'system' ? value : 'system'
  } catch {
    return 'system'
  }
}

function systemDark(): boolean {
  return typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-color-scheme: dark)').matches)
}

let mode: ThemeMode = readStored()
const listeners = new Set<() => void>()

function notify() {
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function resolvedTheme(next: ThemeMode = mode): 'light' | 'dark' {
  if (next === 'system') return systemDark() ? 'dark' : 'light'
  return next
}

let clearAnimTimer: number | undefined

function paint(animate = false) {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  if (animate) {
    root.classList.add('theme-anim')
    if (clearAnimTimer) window.clearTimeout(clearAnimTimer)
    clearAnimTimer = window.setTimeout(() => root.classList.remove('theme-anim'), 260)
  }
  const dark = resolvedTheme() === 'dark'
  root.classList.toggle('dark', dark)
  root.style.colorScheme = dark ? 'dark' : 'light'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[dark ? 'dark' : 'light'])
}

export function applyTheme(next: ThemeMode, sync = true) {
  mode = next
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, next)
    } catch {
      /* private mode / storage disabled */
    }
  }
  paint(true)
  notify()
  if (sync) void pushState({ theme: next })
}

/** Apply a theme fetched from the server without sending it back. */
export function hydrateTheme(next: ThemeMode) {
  applyTheme(next, false)
}

export function useThemeMode(): ThemeMode {
  return useSyncExternalStore(subscribe, () => mode, () => 'system')
}

export function useResolvedTheme(): 'light' | 'dark' {
  return useSyncExternalStore(subscribe, () => resolvedTheme(), () => 'light')
}

if (typeof window !== 'undefined') {
  paint()
  const media = window.matchMedia?.('(prefers-color-scheme: dark)')
  media?.addEventListener?.('change', () => {
    if (mode === 'system') {
      paint()
      notify()
    }
  })
  window.addEventListener('storage', (event) => {
    if (event.key !== STORAGE_KEY) return
    const next = event.newValue
    mode = next === 'light' || next === 'dark' || next === 'system' ? next : 'system'
    paint()
    notify()
  })
}
