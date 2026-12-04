import type { Status } from './types'

/** Parses "YYYY-MM-DD" as a local date, avoiding UTC off-by-one issues. */
function parseLocal(due: string): Date {
  const [y, m, d] = due.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** "Dec 10" (or "Dec 10, 2027" in another year) — compact and locale-aware. */
export function formatDue(due: string): string {
  const date = parseLocal(due)
  const now = new Date()
  const sameYear = date.getFullYear() === now.getFullYear()
  return date.toLocaleDateString(
    undefined,
    sameYear
      ? { month: 'short', day: 'numeric' }
      : { month: 'short', day: 'numeric', year: 'numeric' },
  )
}

/** Classes for overdue / due-today emphasis; done tasks show no emphasis. */
export function dueClass(due: string, status: Status): string {
  if (status === 'done') return 'task-due'
  const date = parseLocal(due)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  if (date.getTime() < today.getTime()) return 'task-due overdue'
  if (date.getTime() === today.getTime()) return 'task-due due-today'
  return 'task-due'
}
