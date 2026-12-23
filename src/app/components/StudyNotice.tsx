import type { ReactNode } from 'react'

import { StudyFrame } from './Shell'
import { EmptyState } from './ui'

export function StudyNotice({
  title,
  onExit,
  icon,
  heading,
  description,
  action,
}: {
  title: string
  onExit: () => void
  icon?: ReactNode
  heading: string
  description?: string
  action?: ReactNode
}) {
  return (
    <StudyFrame title={title} onExit={onExit}>
      <div className="flex flex-1 flex-col items-center justify-center">
        <EmptyState icon={icon} title={heading} description={description} action={action} />
      </div>
    </StudyFrame>
  )
}
