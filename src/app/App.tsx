import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'

import { LoadError } from './components/LoadError'
import { Shell } from './components/Shell'
import { Spinner, ToastProvider } from './components/ui'
import { ApiError, useMe } from './lib/api'
import { pullState } from './lib/cloudState'
import { hydrateLang } from './lib/i18n'
import { hydrateDailyGoal, hydrateVideoState } from './lib/prefs'
import { hydrateTheme } from './lib/theme'
import { CheatSheet } from './pages/CheatSheet'
import { Deck } from './pages/Deck'
import { Exam } from './pages/Exam'
import { FixMistakes } from './pages/FixMistakes'
import { Flashcards } from './pages/Flashcards'
import { Learn } from './pages/Learn'
import { Library } from './pages/Library'
import { Match } from './pages/Match'
import { Qcm } from './pages/Qcm'
import { Review } from './pages/Review'
import { SearchPage } from './pages/Search'
import { Settings } from './pages/Settings'
import { SourcesPage } from './pages/Sources'
import { SetupNeeded } from './pages/SetupNeeded'
import { StatsPage } from './pages/Stats'
import { Write } from './pages/Write'

const client = new QueryClient({
  defaultOptions: {
    queries: {
      // Do not retry client errors (bad request, missing deck, rate limit).
      retry: (failureCount, error) => !(error instanceof ApiError && error.status >= 400 && error.status < 500) && failureCount < 1,
      refetchOnWindowFocus: false,
      staleTime: 15_000,
    },
  },
})

function Gate() {
  const me = useMe()
  // Pull the workspace preferences and video notes once per app load so every
  // device shows the same settings and progress.
  useEffect(() => {
    let cancelled = false
    void pullState().then((state) => {
      if (cancelled || !state) return
      if (state.theme) hydrateTheme(state.theme)
      if (state.lang) hydrateLang(state.lang)
      if (state.dailyGoal) hydrateDailyGoal(state.dailyGoal)
      if (state.videos) for (const [cardId, video] of Object.entries(state.videos)) hydrateVideoState(cardId, video)
    })
    return () => {
      cancelled = true
    }
  }, [])
  if (me.isLoading) {
    return (
      <div className="grid min-h-screen place-items-center">
        <Spinner />
      </div>
    )
  }
  if (me.error) {
    if (me.error instanceof ApiError && (me.error.code === 'database_missing' || me.error.status === 503)) return <SetupNeeded message={me.error.message} />
    return <LoadError error={me.error} title="Could not load the app" onRetry={() => void me.refetch()} />
  }
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route index element={<Library />} />
        <Route path="decks/:id" element={<Deck />} />
        <Route path="search" element={<SearchPage />} />
        <Route path="sources" element={<SourcesPage />} />
        <Route path="stats" element={<StatsPage />} />
        <Route path="settings" element={<Settings />} />
      </Route>
      <Route path="decks/:id/exam" element={<Exam />} />
      <Route path="decks/:id/cheatsheet" element={<CheatSheet />} />
      <Route path="decks/:id/flashcards" element={<Flashcards />} />
      <Route path="decks/:id/learn" element={<Learn />} />
      <Route path="decks/:id/match" element={<Match />} />
      <Route path="decks/:id/qcm" element={<Qcm />} />
      <Route path="decks/:id/fix" element={<FixMistakes />} />
      <Route path="review" element={<Review />} />
      <Route path="decks/:id/write" element={<Write />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export function App() {
  return (
    <QueryClientProvider client={client}>
      <ToastProvider>
        <BrowserRouter>
          <Gate />
        </BrowserRouter>
      </ToastProvider>
    </QueryClientProvider>
  )
}
