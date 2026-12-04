import { ClipboardIcon } from './icons'

interface Props {
  filtersActive: boolean
  onAdd: () => void
  onClearFilters: () => void
}

export default function EmptyState({ filtersActive, onAdd, onClearFilters }: Props) {
  return (
    <div className="empty-state">
      <ClipboardIcon />
      {filtersActive ? (
        <>
          <h2>No tasks match your filters</h2>
          <p>Try a different search, or clear the active filters.</p>
          <button type="button" className="btn" onClick={onClearFilters}>
            Clear filters
          </button>
        </>
      ) : (
        <>
          <h2>No tasks yet — add your first!</h2>
          <p>Track what matters, one task at a time.</p>
          <button type="button" className="btn btn-primary" onClick={onAdd}>
            Add a task
          </button>
        </>
      )}
    </div>
  )
}
