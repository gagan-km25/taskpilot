import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { errorMessage } from '../api'
import { MAX_TITLE_LENGTH, PRIORITY_OPTIONS, STATUS_OPTIONS } from '../constants'
import type { CreateTaskInput, Priority, Status, Task } from '../types'
import { AlertIcon, XIcon } from './icons'

interface Props {
  /** null = create mode; a task = edit mode. */
  task: Task | null
  onClose: () => void
  /** Resolves on success (the app closes the modal); rejects with the failure. */
  onSubmit: (input: CreateTaskInput) => Promise<void>
}

export default function TaskModal({ task, onClose, onSubmit }: Props) {
  const [title, setTitle] = useState(task?.title ?? '')
  const [description, setDescription] = useState(task?.description ?? '')
  const [priority, setPriority] = useState<Priority>(task?.priority ?? 'medium')
  const [status, setStatus] = useState<Status>(task?.status ?? 'todo')
  const [dueDate, setDueDate] = useState(task?.due_date ?? '')
  const [titleError, setTitleError] = useState<string | null>(null)
  const [dueDateError, setDueDateError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const titleRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    titleRef.current?.focus()
  }, [])

  // Escape closes; the page behind stops scrolling while the modal is open.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previousOverflow
    }
  }, [onClose])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    // Mirrors the backend rules: required, trimmed, at most 100 characters.
    const trimmed = title.trim()
    if (trimmed === '') {
      setTitleError('Title is required.')
      return
    }
    if (trimmed.length > MAX_TITLE_LENGTH) {
      setTitleError(`Title must be ${MAX_TITLE_LENGTH} characters or fewer.`)
      return
    }
    // Mirrors the backend: due_date is required (the date input guarantees
    // the YYYY-MM-DD format once a value is present).
    if (dueDate === '') {
      setDueDateError('Due date is required.')
      return
    }
    setSubmitting(true)
    setFormError(null)
    try {
      await onSubmit({
        title: trimmed,
        description: description.trim(),
        priority,
        status,
        due_date: dueDate,
      })
    } catch (err) {
      setFormError(errorMessage(err))
      setSubmitting(false)
    }
  }

  return (
    <div
      className="overlay"
      onClick={e => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div className="modal-header">
          <h2 id="modal-title">{task ? 'Edit task' : 'New task'}</h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>
            <XIcon />
          </button>
        </div>

        <form onSubmit={submit} noValidate>
          <div className="modal-body">
            <div className="field">
              <div className="field-head">
                <label htmlFor="task-title">
                  Title<span className="req" aria-hidden="true">*</span>
                </label>
                <span
                  className={`char-count${title.length > MAX_TITLE_LENGTH ? ' over' : ''}`}
                >
                  {title.length}/{MAX_TITLE_LENGTH}
                </span>
              </div>
              <input
                ref={titleRef}
                id="task-title"
                className="input"
                type="text"
                value={title}
                maxLength={MAX_TITLE_LENGTH + 50}
                aria-invalid={titleError !== null}
                aria-describedby={titleError ? 'task-title-error' : undefined}
                onChange={e => {
                  setTitle(e.target.value)
                  if (titleError) setTitleError(null)
                }}
              />
              {titleError && (
                <span id="task-title-error" className="field-error">
                  {titleError}
                </span>
              )}
            </div>

            <div className="field">
              <label htmlFor="task-description">Description (optional)</label>
              <textarea
                id="task-description"
                className="input textarea"
                value={description}
                rows={3}
                placeholder="Add details, links, or context…"
                onChange={e => setDescription(e.target.value)}
              />
            </div>

            <div className="field-row">
              <div className="field">
                <label htmlFor="task-priority">Priority</label>
                <select
                  id="task-priority"
                  className="input"
                  value={priority}
                  onChange={e => setPriority(e.target.value as Priority)}
                >
                  {PRIORITY_OPTIONS.map(o => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="task-status">Status</label>
                <select
                  id="task-status"
                  className="input"
                  value={status}
                  onChange={e => setStatus(e.target.value as Status)}
                >
                  {STATUS_OPTIONS.map(o => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="field">
              <div className="field-head">
                <label htmlFor="task-due">
                  Due date<span className="req" aria-hidden="true">*</span>
                </label>
              </div>
              <input
                id="task-due"
                className="input"
                type="date"
                required
                value={dueDate}
                aria-invalid={dueDateError !== null}
                aria-describedby={dueDateError ? 'task-due-error' : undefined}
                onChange={e => {
                  setDueDate(e.target.value)
                  if (dueDateError) setDueDateError(null)
                }}
              />
              {dueDateError && (
                <span id="task-due-error" className="field-error">
                  {dueDateError}
                </span>
              )}
            </div>

            {formError && (
              <div className="form-error" role="alert">
                <AlertIcon />
                {formError}
              </div>
            )}
          </div>

          <div className="modal-footer">
            <button type="button" className="btn" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Saving…' : task ? 'Save changes' : 'Add task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
