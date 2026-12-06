import { PRIORITY_META, STATUS_META } from '../constants'
import { dueClass, formatDue } from '../date'
import type { Task } from '../types'
import { CalendarIcon, CheckIcon, PencilIcon, TrashIcon } from './icons'

interface Props {
  tasks: Task[]
  togglingId: number | null
  onToggle: (task: Task) => void
  onEdit: (task: Task) => void
  onDelete: (task: Task) => void
}

export default function TaskList({ tasks, togglingId, onToggle, onEdit, onDelete }: Props) {
  return (
    <ul className="task-list" role="list">
      {tasks.map(task => {
        const isDone = task.status === 'done'
        const busy = togglingId === task.id
        return (
          <li
            key={task.id}
            className={`task-row${isDone ? ' is-done' : ''}${busy ? ' is-busy' : ''}`}
          >
            <button
              type="button"
              role="checkbox"
              aria-checked={isDone}
              aria-label={
                isDone ? `Mark "${task.title}" as to do` : `Mark "${task.title}" as done`
              }
              className="task-check"
              disabled={busy}
              onClick={() => onToggle(task)}
            >
              {isDone && <CheckIcon />}
            </button>

            <div className="task-main">
              <span className="task-title">{task.title}</span>
              {task.description && (
                <span className="task-description">{task.description}</span>
              )}
              <div className="task-meta">
                <span className={`badge ${STATUS_META[task.status].badgeClass}`}>
                  {STATUS_META[task.status].label}
                </span>
                <span className={`badge ${PRIORITY_META[task.priority].badgeClass}`}>
                  {PRIORITY_META[task.priority].label}
                </span>
                {task.due_date && (
                  <span className={dueClass(task.due_date, task.status)}>
                    <CalendarIcon />
                    {formatDue(task.due_date)}
                  </span>
                )}
              </div>
            </div>

            <div className="task-actions">
              <button
                type="button"
                className="icon-btn"
                aria-label={`Edit "${task.title}"`}
                onClick={() => onEdit(task)}
              >
                <PencilIcon />
              </button>
              <button
                type="button"
                className="icon-btn danger"
                aria-label={`Delete "${task.title}"`}
                onClick={() => onDelete(task)}
              >
                <TrashIcon />
              </button>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
