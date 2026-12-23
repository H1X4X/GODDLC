import { BarChart3, BookOpen, CalendarCheck, Flame, Keyboard, Moon, Pause, Play, RotateCcw, Search as SearchIcon, Settings, Sun } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'

import { BRAND } from '../../shared/types'
import { useMe } from '../lib/api'
import { cx } from '../lib/cx'
import { useI18n } from '../lib/i18n'
import { applyTheme, useResolvedTheme } from '../lib/theme'
import { Dialog } from './ui'

export function Logo({ className }: { className?: string }) {
  return (
    <Link to="/" className={cx('inline-flex items-center gap-2.5 text-[16px] font-semibold tracking-tight', className)}>
      <span className="relative grid size-8 place-items-center rounded-[11px] bg-accent">
        <span className="absolute h-[12px] w-[18px] -rotate-12 rounded-[4px] bg-white/35" />
        <span className="relative h-[12px] w-[18px] rounded-[4px] bg-white" />
      </span>
      {BRAND}
    </Link>
  )
}

const SHORTCUTS: [string, string][] = [
  ['?', 'Open keyboard shortcuts'],
  ['/', 'Focus global search'],
  ['Space / Enter', 'Flip the current flashcard'],
  ['1–4', 'Rate Again / Hard / Good / Easy after flipping'],
  ['← / →', 'Again / Good on flashcards and review'],
  ['1–4 or A–D', 'Choose a QCM or exam option'],
  ['Esc', 'Close dialogs'],
]

function FocusTimer() {
  const [left, setLeft] = useState(25 * 60)
  const [running, setRunning] = useState(false)
  useEffect(() => {
    if (!running) return
    const id = window.setInterval(() => {
      setLeft((v) => {
        if (v <= 1) {
          setRunning(false)
          return 0
        }
        return v - 1
      })
    }, 1000)
    return () => window.clearInterval(id)
  }, [running])
  function reset() {
    setRunning(false)
    setLeft(25 * 60)
  }
  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        onClick={() => {
          if (left === 0) setLeft(25 * 60)
          setRunning((r) => !r)
        }}
        title="Focus timer (25 min)"
        aria-label={running ? 'Pause focus timer' : 'Start focus timer'}
        className={cx(
          'inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[12px] font-semibold tabular-nums transition-colors',
          left === 0 ? 'bg-success-soft text-success' : running ? 'bg-accent-soft text-accent' : 'bg-surface-2 text-muted hover:text-fg',
        )}
      >
        {running ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
        {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
      </button>
      {left !== 25 * 60 && (
        <button type="button" onClick={reset} aria-label="Reset focus timer" title="Reset timer" className="grid size-7 place-items-center rounded-full text-faint hover:bg-surface-2 hover:text-fg">
          <RotateCcw className="size-3.5" />
        </button>
      )}
    </div>
  )
}

export function Shell() {
  const { data: me } = useMe()
  const theme = useResolvedTheme()
  const { t } = useI18n()
  const location = useLocation()
  const navigate = useNavigate()
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const link = 'inline-flex h-9 items-center rounded-control px-3.5 text-[14px] font-medium transition-colors'

  useEffect(() => {
    // Keep deep links from "Fix my mistakes" (?card=...) able to scroll to their card.
    if (!new URLSearchParams(location.search).has('card')) window.scrollTo(0, 0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === '?') {
        e.preventDefault()
        setShortcutsOpen((v) => !v)
      } else if (e.key === '/') {
        e.preventDefault()
        navigate('/search')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [navigate])

  const mobileLink = ({ isActive }: { isActive: boolean }) =>
    cx('flex h-12 flex-col items-center justify-center gap-0.5 rounded-control text-[10.5px] font-medium transition-colors [&_svg]:size-[18px]', isActive ? 'bg-surface text-fg shadow-card' : 'text-muted')

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-line bg-bg/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1120px] items-center justify-between px-5 sm:px-8">
          <div className="flex items-center gap-8">
            <Logo />
            <nav className="hidden items-center gap-1 sm:flex">
              <NavLink to="/" end className={({ isActive }) => cx(link, isActive ? 'bg-surface text-fg shadow-card' : 'text-muted hover:text-fg')}>
                {t('Library')}
              </NavLink>
              <NavLink to="/review" className={({ isActive }) => cx(link, isActive ? 'bg-surface text-fg shadow-card' : 'text-muted hover:text-fg')}>
                {t('Review')}
              </NavLink>
              <NavLink to="/search" className={({ isActive }) => cx(link, isActive ? 'bg-surface text-fg shadow-card' : 'text-muted hover:text-fg')}>
                {t('Search')}
              </NavLink>
              <NavLink to="/sources" className={({ isActive }) => cx(link, isActive ? 'bg-surface text-fg shadow-card' : 'text-muted hover:text-fg')}>
                {t('Sources')}
              </NavLink>
              <NavLink to="/stats" className={({ isActive }) => cx(link, isActive ? 'bg-surface text-fg shadow-card' : 'text-muted hover:text-fg')}>
                {t('Progress')}
              </NavLink>
            </nav>
          </div>
          <div className="flex items-center gap-2">
            {me && me.streak > 0 && (
              <Link to="/stats" className="inline-flex h-9 items-center gap-1.5 rounded-control bg-warning-soft px-3 text-[13.5px] font-semibold text-warning">
                <Flame className="size-4" />
                {me.streak}
              </Link>
            )}
            <button
              type="button"
              onClick={() => setShortcutsOpen(true)}
              aria-label="Keyboard shortcuts"
              title="Keyboard shortcuts (?)"
              className="hidden size-9 place-items-center rounded-full text-muted transition-[background-color,color,transform] duration-150 hover:bg-surface hover:text-fg active:scale-95 sm:grid"
            >
              <Keyboard className="size-[18px]" />
            </button>
            <button
              type="button"
              onClick={() => applyTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
              className="grid size-9 place-items-center rounded-full text-muted transition-[background-color,color,transform] duration-150 hover:bg-surface hover:text-fg active:scale-95"
            >
              {theme === 'dark' ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
            </button>
            <NavLink
              to="/settings"
              aria-label="Settings"
              className={({ isActive }) => cx('grid size-9 place-items-center rounded-full transition-colors', isActive ? 'bg-surface text-fg shadow-card' : 'text-muted hover:bg-surface hover:text-fg')}
            >
              <Settings className="size-[18px]" />
            </NavLink>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1120px] px-5 py-8 pb-24 sm:px-8 sm:py-10 sm:pb-10">
        <div key={location.pathname} className="page-enter">
          <Outlet />
        </div>
      </main>
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 gap-0.5 border-t border-line bg-bg/90 px-2 py-1.5 backdrop-blur-xl sm:hidden">
        <NavLink to="/" end className={mobileLink}>
          <BookOpen />
          {t('Library')}
        </NavLink>
        <NavLink to="/review" className={mobileLink}>
          <CalendarCheck />
          {t('Review')}
        </NavLink>
        <NavLink to="/search" className={mobileLink}>
          <SearchIcon />
          {t('Search')}
        </NavLink>
        <NavLink to="/stats" className={mobileLink}>
          <BarChart3 />
          {t('Progress')}
        </NavLink>
        <NavLink to="/settings" className={mobileLink}>
          <Settings />
          {t('Settings')}
        </NavLink>
      </nav>

      <Dialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} title={t('Keyboard shortcuts')} description={t('Work faster without reaching for the mouse.')} width={440}>
        <ul className="divide-y divide-line text-[13.5px]">
          {SHORTCUTS.map(([key, label]) => (
            <li key={key} className="flex items-center justify-between gap-4 py-2.5">
              <span className="text-muted">{t(label)}</span>
              <kbd className="shrink-0 rounded-[7px] border border-line-strong bg-surface-2 px-2 py-0.5 text-[12px] font-semibold text-fg">{key}</kbd>
            </li>
          ))}
        </ul>
      </Dialog>
    </div>
  )
}

/** Full-screen frame for study modes: a slim header with a way out. */
export function StudyFrame({ title, progress, onExit, children, right }: { title: string; progress?: number; onExit: () => void; children: React.ReactNode; right?: React.ReactNode }) {
  const { t } = useI18n()
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 bg-bg/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[920px] items-center gap-3 px-4 sm:gap-4 sm:px-8">
          <button type="button" onClick={onExit} className="inline-flex h-9 shrink-0 items-center rounded-control px-2.5 text-[14px] font-medium text-muted transition-colors hover:bg-surface hover:text-fg sm:px-3">
            {t('Exit')}
          </button>
          <p className="min-w-0 flex-1 truncate text-center text-[14px] font-medium">{title}</p>
          <div className="flex shrink-0 items-center gap-2">
            <FocusTimer />
            {right && <div className="flex min-w-[48px] justify-end">{right}</div>}
          </div>
        </div>
        {progress !== undefined && (
          <div className="mx-auto h-1 max-w-[920px] px-5 sm:px-8">
            <div className="h-full overflow-hidden rounded-[2px] bg-raised">
              <div className="h-full rounded-[2px] bg-accent transition-[width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]" style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
          </div>
        )}
      </header>
      <main className="mx-auto flex w-full max-w-[920px] flex-1 flex-col px-5 py-8 sm:px-8">{children}</main>
    </div>
  )
}
