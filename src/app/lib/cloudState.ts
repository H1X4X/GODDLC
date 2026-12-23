// Cloud-synced small state (theme, language, daily goal, video notes/progress)
// stored in D1 through /api/state so every device sees the same workspace.

export type CloudVideo = { watched: boolean; note: string }

export type CloudState = {
  theme?: 'light' | 'dark' | 'system'
  lang?: 'en' | 'fr' | 'ar'
  dailyGoal?: number
  videos?: Record<string, CloudVideo>
}

export type StatePatch = {
  theme?: 'light' | 'dark' | 'system'
  lang?: 'en' | 'fr' | 'ar'
  dailyGoal?: number
  video?: { cardId: string; watched: boolean; note: string }
}

export async function pullState(): Promise<CloudState | null> {
  try {
    const response = await fetch('/api/state', { credentials: 'same-origin', headers: { accept: 'application/json' } })
    if (!response.ok) return null
    return (await response.json()) as CloudState
  } catch {
    return null
  }
}

export async function pushState(patch: StatePatch): Promise<void> {
  try {
    await fetch('/api/state', {
      method: 'PUT',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify(patch),
      keepalive: true,
    })
  } catch {
    /* offline or transient error: local value is kept and will sync later */
  }
}
