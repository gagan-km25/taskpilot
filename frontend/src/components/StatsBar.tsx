import type { Stats } from '../types'

interface Props {
  stats: Stats | null
}

/** Stat tiles follow the label + semibold value contract; proportional
 * figures, auto-compact at large counts, text always in text inks. The small
 * colored dot carries the status identity beside the label, never alone. */
function formatCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 10_000) return `${(n / 1_000).toFixed(1)}K`
  return n.toLocaleString()
}

export default function StatsBar({ stats }: Props) {
  const tiles = [
    { label: 'Total', dot: null as string | null, value: stats?.total },
    { label: 'To do', dot: 'var(--status-todo)', value: stats?.todo },
    { label: 'In progress', dot: 'var(--status-progress)', value: stats?.in_progress },
    { label: 'Done', dot: 'var(--status-done)', value: stats?.done },
  ]

  return (
    <section className="stats-bar" aria-label="Task statistics">
      {tiles.map(tile => (
        <div key={tile.label} className="stat-tile">
          <span className="stat-label">
            {tile.dot && (
              <span className="stat-dot" style={{ background: tile.dot }} aria-hidden="true" />
            )}
            {tile.label}
          </span>
          <span className="stat-value">
            {stats ? formatCount(tile.value ?? 0) : '–'}
          </span>
        </div>
      ))}
    </section>
  )
}
