// Small local preferences (daily goal, video notes/progress) kept in
// localStorage so they work offline and cost nothing to store.

const GOAL_KEY = 'goddlc-daily-goal'
const GOAL_EVENT = 'goddlc-goal-change'

export function getDailyGoal(): number {
  if (typeof window === 'undefined') return 20
  try {
    const n = Number(window.localStorage.getItem(GOAL_KEY))
    return Number.isFinite(n) && n >= 5 && n <= 500 ? Math.round(n) : 20
  } catch {
    return 20
  }
}

export function setDailyGoal(n: number) {
  const value = Math.min(500, Math.max(5, Math.round(Number(n) || 20)))
  try {
    window.localStorage.setItem(GOAL_KEY, String(value))
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event(GOAL_EVENT))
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

export function setVideoState(cardId: string, state: VideoState) {
  try {
    window.localStorage.setItem(videoKey(cardId), JSON.stringify(state))
  } catch {
    /* ignore */
  }
}
