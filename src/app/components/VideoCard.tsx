import { Check, ExternalLink, Play, StickyNote } from 'lucide-react'
import { useEffect, useState } from 'react'

import { getVideoState, onVideoStateChange, setVideoState, type VideoState } from '../lib/prefs'
import type { VideoInfo } from '../../shared/video'

// Video card on the deck page: YouTube thumbnail preview, direct link, a
// watched toggle and a small personal note stored locally in this browser.
export function VideoPreviewCard({ cardId, video }: { cardId: string; video: VideoInfo }) {
  const [state, setState] = useState<VideoState>(() => getVideoState(cardId))
  const [notesOpen, setNotesOpen] = useState(() => Boolean(getVideoState(cardId).note))

  useEffect(() => onVideoStateChange(cardId, () => setState(getVideoState(cardId))), [cardId])

  function update(next: VideoState) {
    setState(next)
    setVideoState(cardId, next)
  }

  return (
    <div
      id={`card-${cardId}`}
      className={`flex flex-col overflow-hidden rounded-card bg-surface shadow-card transition-[box-shadow,transform] hover:-translate-y-0.5 hover:shadow-pop ${
        state.watched ? 'ring-1 ring-success/50' : ''
      }`}
    >
      <a href={video.url} target="_blank" rel="noreferrer" className="group relative block aspect-video overflow-hidden bg-surface-2">
        <img src={video.thumbnail} alt="" loading="lazy" className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
        <span className="absolute inset-0 grid place-items-center bg-black/25 transition-colors group-hover:bg-black/35">
          <span className="round grid size-12 place-items-center rounded-full bg-surface/95 text-accent shadow-pop transition-transform group-hover:scale-105">
            <Play className="ml-0.5 size-5 fill-current" />
          </span>
        </span>
        {state.watched && (
          <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-success px-2 py-1 text-[11px] font-semibold text-white shadow-card">
            <Check className="size-3" />
            Watched
          </span>
        )}
      </a>
      <div className="flex flex-1 flex-col p-4">
        <a href={video.url} target="_blank" rel="noreferrer" className="line-clamp-2 block text-[14.5px] font-semibold leading-snug transition-colors hover:text-accent">
          {video.title}
        </a>
        {video.description && <p className="mt-1.5 line-clamp-2 block text-[12.5px] leading-relaxed text-muted">{video.description}</p>}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => update({ ...state, watched: !state.watched })}
            className={`inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[11.5px] font-semibold transition-colors ${
              state.watched ? 'bg-success-soft text-success' : 'bg-surface-2 text-muted hover:text-fg'
            }`}
          >
            <Check className="size-3.5" />
            {state.watched ? 'Watched' : 'Mark watched'}
          </button>
          <button
            type="button"
            onClick={() => setNotesOpen((v) => !v)}
            className="inline-flex h-7 items-center gap-1 rounded-full bg-surface-2 px-2.5 text-[11.5px] font-semibold text-muted transition-colors hover:text-fg"
          >
            <StickyNote className="size-3.5" />
            {state.note ? 'Edit note' : 'Add note'}
          </button>
          <a href={video.url} target="_blank" rel="noreferrer" className="ml-auto inline-flex items-center gap-1 text-[12px] font-semibold text-accent hover:text-accent-deep">
            YouTube
            <ExternalLink className="size-3" />
          </a>
        </div>
        {notesOpen && (
          <textarea
            value={state.note}
            onChange={(e) => update({ ...state, note: e.target.value })}
            placeholder="Notes for this video…"
            aria-label={`Notes for ${video.title}`}
            className="mt-2 min-h-[62px] w-full resize-y rounded-control border border-line-strong bg-surface-2 px-2.5 py-2 text-[12.5px] leading-relaxed text-fg outline-none transition-colors placeholder:text-faint focus:border-accent"
          />
        )}
      </div>
    </div>
  )
}
