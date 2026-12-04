import type { Priority, Status } from './types'

export const STATUS_OPTIONS: { value: Status; label: string }[] = [
  { value: 'todo', label: 'To do' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'done', label: 'Done' },
]

export const PRIORITY_OPTIONS: { value: Priority; label: string }[] = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
]

export const STATUS_META: Record<Status, { label: string; chipClass: string; badgeClass: string }> = {
  todo: { label: 'To do', chipClass: 'chip-todo', badgeClass: 'badge-todo' },
  in_progress: { label: 'In progress', chipClass: 'chip-progress', badgeClass: 'badge-progress' },
  done: { label: 'Done', chipClass: 'chip-done', badgeClass: 'badge-done' },
}

export const PRIORITY_META: Record<
  Priority,
  { label: string; chipClass: string; badgeClass: string }
> = {
  low: { label: 'Low', chipClass: 'chip-low', badgeClass: 'badge-low' },
  medium: { label: 'Medium', chipClass: 'chip-medium', badgeClass: 'badge-medium' },
  high: { label: 'High', chipClass: 'chip-high', badgeClass: 'badge-high' },
}

export const MAX_TITLE_LENGTH = 100
