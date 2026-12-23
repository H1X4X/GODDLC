// Daily goal and video notes/progress: kept in localStorage for instant access
// and offline use, and synced to D1 via /api/state so every device agrees.

import { pushState } from './cloudState'

const GOAL_KEY = 'goddlc-daily-goal'
const GOAL_EVENT = 'goddlc-goal-change'
const VIDEO_EVENT = 'goddlc-video-change'

export function getDailyGoal(): number {
  if (typeof window === 'undefined') return 20
  try {
    const n = Number(window.localStorage.getItem(GOAL_KEY))
    return Number.isFinite(n) && n >= 5 && n <= 500 ? Math.round(n) : 20
  } catch {
    return 20
  }
}

export function setDailyGoal(n: number, sync = true) {
  const value = Math.min(500, Math.max(5, Math.round(Number(n) || 20)))
  try {
    window.localStorage.setItem(GOAL_KEY, String(value))
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event(GOAL_EVENT))
  if (sync) void pushState({ dailyGoal: value })
}

/** Apply the server's daily goal without sending it back. */
export function hydrateDailyGoal(n: number) {
  setDailyGoal(n, false)
}

export function onDailyGoalChange(listener: () => void): () => void {
  window.addEventListener(GOAL_EVENT, listener)
  window.addEventListener('storage', listener)
  return () => {
    window.removeEventListener(GOAL_EVENT, listener)
    window.removeEventListener('storage', listener)
  }
}

export type VideoState = { watched: boolean; note: string }

function videoKey(cardId: string) {
  return `goddlc-video:${cardId}`
}

export function getVideoState(cardId: string): VideoState {
  if (typeof window === 'undefined') return { watched: false, note: '' }
  try {
    const raw = window.localStorage.getItem(videoKey(cardId))
    if (!raw) return { watched: false, note: '' }
    const parsed = JSON.parse(raw) as Partial<VideoState>
    return { watched: Boolean(parsed.watched), note: typeof parsed.note === 'string' ? parsed.note : '' }
  } catch {
    return { watched: false, note: '' }
  }
}

const videoPushTimers = new Map<string, number>()

export function setVideoState(cardId: string, state: VideoState, sync = true) {
  try {
    window.localStorage.setItem(videoKey(cardId), JSON.stringify(state))
  } catch {
    /* ignore */
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(VIDEO_EVENT, { detail: { cardId } }))
    if (sync) {
      const previous = videoPushTimers.get(cardId)
      if (previous) window.clearTimeout(previous)
      videoPushTimers.set(
        cardId,
        window.setTimeout(() => {
          videoPushTimers.delete(cardId)
          void pushState({ video: { cardId, watched: state.watched, note: state.note } })
        }, 350),
      )
    }
  }
}

/** Apply server video state without sending it back. */
export function hydrateVideoState(cardId: string, state: VideoState) {
  setVideoState(cardId, state, false)
}

export function onVideoStateChange(cardId: string, listener: () => void): () => void {
  const handler = (event: Event) => {
    const detail = (event as CustomEvent<{ cardId?: string }>).detail
    if (!detail?.cardId || detail.cardId === cardId) listener()
  }
  window.addEventListener(VIDEO_EVENT, handler)
  return () => window.removeEventListener(VIDEO_EVENT, handler)
}
