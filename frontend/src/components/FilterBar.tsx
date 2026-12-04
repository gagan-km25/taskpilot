import { PRIORITY_META, PRIORITY_OPTIONS, STATUS_META, STATUS_OPTIONS } from '../constants'
import type { Priority, Status } from '../types'
import { SearchIcon } from './icons'

interface Props {
  statusFilter: string
  priorityFilter: string
  searchInput: string
  onStatusChange: (value: string) => void
  onPriorityChange: (value: string) => void
  onSearchChange: (value: string) => void
}

export default function FilterBar({
  statusFilter,
  priorityFilter,
  searchInput,
  onStatusChange,
  onPriorityChange,
  onSearchChange,
}: Props) {
  const statusChips: { value: string; label: string; cls?: string }[] = [
    { value: '', label: 'All' },
    ...STATUS_OPTIONS.map(o => ({ ...o, cls: STATUS_META[o.value as Status].chipClass })),
  ]
  const priorityChips: { value: string; label: string; cls?: string }[] = [
    { value: '', label: 'All' },
    ...PRIORITY_OPTIONS.map(o => ({ ...o, cls: PRIORITY_META[o.value as Priority].chipClass })),
  ]

  return (
    <div className="filter-bar">
      <div className="chip-group" role="group" aria-label="Filter by status">
        {statusChips.map(chip => (
          <button
            key={chip.value}
            type="button"
            className={`chip${statusFilter === chip.value ? ' is-active' : ''}${
              chip.cls ? ` ${chip.cls}` : ''
            }`}
            aria-pressed={statusFilter === chip.value}
            onClick={() => onStatusChange(chip.value)}
          >
            {chip.label}
          </button>
        ))}
      </div>

      <span className="chip-divider" aria-hidden="true" />

      <div className="chip-group" role="group" aria-label="Filter by priority">
        {priorityChips.map(chip => (
          <button
            key={chip.value}
            type="button"
            className={`chip${priorityFilter === chip.value ? ' is-active' : ''}${
              chip.cls ? ` ${chip.cls}` : ''
            }`}
            aria-pressed={priorityFilter === chip.value}
            onClick={() => onPriorityChange(chip.value)}
          >
            {chip.label}
          </button>
        ))}
      </div>

      <div className="search-box">
        <SearchIcon />
        <input
          type="search"
          value={searchInput}
          onChange={e => onSearchChange(e.target.value)}
          placeholder="Search tasks…"
          aria-label="Search tasks by title"
        />
      </div>
    </div>
  )
}
