import { Download, Monitor, Moon, Sun } from 'lucide-react'
import { useState } from 'react'

import { Badge, Button, ConfirmDialog, Spinner, useToast } from '../components/ui'
import { api, useApiMutation, useMe } from '../lib/api'
import { pullState } from '../lib/cloudState'
import { deckToExport, downloadText } from '../lib/exportImport'
import { useI18n } from '../lib/i18n'
import { getDailyGoal, hydrateVideoState, setDailyGoal } from '../lib/prefs'
import { applyTheme, useThemeMode } from '../lib/theme'
import type { Card, Deck } from '../../shared/types'

export function Settings() {
  const { data: me } = useMe()
  const toast = useToast()
  const theme = useThemeMode()
  const { t, lang, setLang } = useI18n()
  const [confirm, setConfirm] = useState<'reset' | 'clear' | 'progress' | null>(null)
  const [goal, setGoal] = useState(getDailyGoal())
  const [exporting, setExporting] = useState(false)
  async function exportAll() {
    setExporting(true)
    try {
      const list = await api<{ items: Deck[] }>('/decks')
      const backups = []
      for (const deck of list.items) {
        const detail = await api<{ deck: Deck; cards: Card[] }>(`/decks/${deck.id}`)
        backups.push(deckToExport(detail.deck, detail.cards))
      }
      downloadText(`goddlc-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ app: 'GODDLC', exportedAt: new Date().toISOString(), decks: backups }, null, 2))
      toast(`Exported ${backups.length} decks`)
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Export failed', 'danger')
    } finally {
      setExporting(false)
    }
  }
  const keys = ['me', 'decks', 'deck', 'stats', 'review', 'mistakes']
  const reset = useApiMutation(() => api('/account/reset', { method: 'POST' }), keys, {
    onSuccess: () => {
      setConfirm(null)
      toast('Starter decks restored')
    },
  })
  const clear = useApiMutation(() => api('/account/data', { method: 'DELETE' }), keys, {
    onSuccess: () => {
      setConfirm(null)
      toast('Library cleared')
    },
  })
  const resetProgress = useApiMutation(() => api('/account/progress', { method: 'DELETE' }), keys, {
    onSuccess: () => {
      setConfirm(null)
      toast('Progress reset on all devices')
      // Refresh local video state from D1 (watched flags were cleared there).
      void pullState().then((state) => {
        if (!state?.videos) return
        for (const [cardId, video] of Object.entries(state.videos)) hydrateVideoState(cardId, video)
      })
    },
  })
  if (!me) {
    return (
      <div className="grid min-h-[40vh] place-items-center">
        <Spinner />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-[640px]">
      <h1 className="text-[26px] font-bold tracking-[-0.02em]">{t('Settings')}</h1>
      <p className="mt-1 text-[13.5px] text-muted">Your library, progress, settings and video notes are saved on this site and synced across devices. No account is needed.</p>

      <section className="mt-8">
        <h2 className="text-[14px] font-semibold">{t('Appearance')}</h2>
        <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-card bg-surface p-1.5 shadow-card">
          {(
            [
              ['light', 'Light', Sun],
              ['dark', 'Dark', Moon],
              ['system', 'System', Monitor],
            ] as const
          ).map(([value, label, Icon]) => (
            <button
              key={value}
              type="button"
              aria-pressed={theme === value}
              onClick={() => applyTheme(value)}
              className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-control text-[13px] font-medium transition-colors ${
                theme === value ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-surface-2 hover:text-fg'
              }`}
            >
              <Icon className="size-4" />
              {t(label)}
            </button>
          ))}
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-[14px] font-semibold">{t('Language')}</h2>
        <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-card bg-surface p-1.5 shadow-card" role="group" aria-label={t('Language')}>
          {(
            [
              ['en', 'English'],
              ['fr', 'Français'],
              ['ar', 'العربية'],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={lang === value}
              onClick={() => setLang(value)}
              className={`inline-flex h-10 items-center justify-center rounded-control text-[13px] font-medium transition-colors ${
                lang === value ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-surface-2 hover:text-fg'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-[14px] font-semibold">{t('Daily goal')}</h2>
        <div className="mt-3 rounded-card bg-surface p-4 shadow-card">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[13.5px] font-medium">{t('Cards to review per day')}</span>
            <span className="text-[13.5px] font-semibold tabular-nums text-accent">{goal}</span>
          </div>
          <input
            type="range"
            min={5}
            max={100}
            step={5}
            value={goal}
            aria-label="Daily card goal"
            onChange={(e) => {
              const next = Number(e.target.value)
              setGoal(next)
              setDailyGoal(next)
            }}
            className="mt-3 w-full accent-[var(--color-accent)]"
          />
          <p className="mt-1 text-[12.5px] text-muted">Progress shows on the Library page. Saved in this browser.</p>
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-[14px] font-semibold">{t('Storage')}</h2>
        <ul className="mt-3 divide-y divide-line rounded-card bg-surface shadow-card">
          {[
            ['Database', me.capabilities.database, 'D1 via the DB binding'],
            ['Card images', me.capabilities.files, 'R2 via the FILES binding'],
          ].map(([label, ok, detail]) => (
            <li key={label as string} className="flex h-13 items-center gap-3 px-4">
              <span className="min-w-0 flex-1">
                <span className="block text-[13.5px] font-medium">{label}</span>
                <span className="block truncate text-[12px] text-faint">{detail}</span>
              </span>
              <Badge tone={ok ? 'success' : 'neutral'} dot>
                {ok ? 'Connected' : 'Not connected'}
              </Badge>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8">
        <h2 className="text-[14px] font-semibold">{t('Data')}</h2>
        <div className="mt-3 divide-y divide-line rounded-card bg-surface shadow-card">
          <div className="flex items-center gap-3 p-4">
            <span className="min-w-0 flex-1">
              <span className="block text-[13.5px] font-medium">{t('Export all decks')}</span>
              <span className="block text-[12.5px] text-muted">Download a JSON backup of every deck and card (can be imported again).</span>
            </span>
            <Button loading={exporting} onClick={() => void exportAll()}>
              <Download />
              {t('Export')}
            </Button>
          </div>
          <div className="flex items-center gap-3 p-4">
            <span className="min-w-0 flex-1">
              <span className="block text-[13.5px] font-medium">Reset progress</span>
              <span className="block text-[12.5px] text-muted">Clears mastery, due dates, sessions, streak, mistakes and watched videos on all devices. Keeps decks, cards and notes.</span>
            </span>
            <Button onClick={() => setConfirm('progress')}>Reset</Button>
          </div>
          <div className="flex items-center gap-3 p-4">
            <span className="min-w-0 flex-1">
              <span className="block text-[13.5px] font-medium">{t('Restore starter decks')}</span>
              <span className="block text-[12.5px] text-muted">Replaces your library with the starter course decks.</span>
            </span>
            <Button onClick={() => setConfirm('reset')}>{t('Restore')}</Button>
          </div>
          <div className="flex items-center gap-3 p-4">
            <span className="min-w-0 flex-1">
              <span className="block text-[13.5px] font-medium">{t('Clear library')}</span>
              <span className="block text-[12.5px] text-muted">Deletes every deck, card, image and session. This cannot be undone.</span>
            </span>
            <Button variant="danger" onClick={() => setConfirm('clear')}>
              {t('Clear')}
            </Button>
          </div>
        </div>
      </section>

      <ConfirmDialog open={confirm === 'progress'} onClose={() => setConfirm(null)} onConfirm={() => resetProgress.mutate(undefined)} loading={resetProgress.isPending} title="Reset all progress?" description="Mastery, due dates, sessions, streak, mistakes and watched videos are cleared on every device. Decks, cards and notes stay." confirmLabel="Reset progress" />
      <ConfirmDialog open={confirm === 'reset'} onClose={() => setConfirm(null)} onConfirm={() => reset.mutate(undefined)} loading={reset.isPending} title="Restore starter decks?" description="Your current decks and progress are replaced." confirmLabel="Restore" />
      <ConfirmDialog open={confirm === 'clear'} onClose={() => setConfirm(null)} onConfirm={() => clear.mutate(undefined)} loading={clear.isPending} title="Clear your library?" description="Every deck, card, image and session is deleted." confirmLabel="Clear everything" />
    </div>
  )
}
