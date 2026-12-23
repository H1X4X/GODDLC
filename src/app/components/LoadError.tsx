import { useNavigate } from 'react-router'

import { ApiError } from '../lib/api'
import { Button, ErrorState } from './ui'

export function LoadError({
  error,
  onRetry,
  title = 'Could not load this page',
  fullScreen = true,
}: {
  error: unknown
  onRetry: () => void
  title?: string
  fullScreen?: boolean
}) {
  const navigate = useNavigate()
  const notFound = error instanceof ApiError && error.status === 404
  const message = notFound ? 'This deck does not exist or was deleted.' : error instanceof Error && error.message ? error.message : 'Check your connection and try again.'
  return (
    <div className={fullScreen ? 'grid min-h-screen place-items-center p-6' : ''}>
      <ErrorState
        title={notFound ? 'Deck not found' : title}
        description={message}
        action={
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button onClick={onRetry}>Try again</Button>
            <Button onClick={() => navigate('/')}>Back to library</Button>
          </div>
        }
      />
    </div>
  )
}
