import { cx } from '../lib/cx'
import { useI18n } from '../lib/i18n'
import type { StudyGrade } from '../../shared/types'

const OPTIONS: { grade: StudyGrade; label: string; key: string; className: string }[] = [
  { grade: 'again', label: 'Again', key: '1', className: 'border-danger/30 bg-danger-soft text-danger hover:border-danger' },
  { grade: 'hard', label: 'Hard', key: '2', className: 'border-warning/30 bg-warning-soft text-warning hover:border-warning' },
  { grade: 'good', label: 'Good', key: '3', className: 'border-success/30 bg-success-soft text-success hover:border-success' },
  { grade: 'easy', label: 'Easy', key: '4', className: 'border-accent/30 bg-accent-soft text-accent hover:border-accent' },
]

// Four-button spaced-repetition rating shown after flipping a flashcard.
export function RatingButtons({ onRate }: { onRate: (grade: StudyGrade) => void }) {
  const { t } = useI18n()
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
      {OPTIONS.map((option) => (
        <button
          key={option.grade}
          type="button"
          onClick={() => onRate(option.grade)}
          className={cx(
            'flex h-14 flex-col items-center justify-center rounded-[16px] border-2 text-[14.5px] font-semibold transition-[border-color,background-color,transform] duration-150 active:scale-[0.98]',
            option.className,
          )}
        >
          <span>{t(option.label)}</span>
          <span className="text-[11px] font-medium opacity-70">press {option.key}</span>
        </button>
      ))}
    </div>
  )
}
