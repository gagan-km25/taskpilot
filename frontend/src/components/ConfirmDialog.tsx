import { useEffect, useRef, useState } from 'react'
import type { Task } from '../types'
import { TrashIcon } from './icons'

interface Props {
  task: Task
  onClose: () => void
  onConfirm: () => Promise<void>
}

export default function ConfirmDialog({ task, onClose, onConfirm }: Props) {
  const [deleting, setDeleting] = useState(false)
  const cancelRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    cancelRef.current?.focus()
  }, [])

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

  const confirm = async () => {
    setDeleting(true)
    try {
      await onConfirm()
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div
      className="overlay"
      onClick={e => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        className="modal dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
      >
        <div className="dialog-icon">
          <TrashIcon />
        </div>
        <h2 id="confirm-title">Delete this task?</h2>
        <p className="dialog-text">
          “{task.title}” will be permanently removed. This can’t be undone.
        </p>
        <div className="dialog-actions">
          <button ref={cancelRef} type="button" className="btn" onClick={onClose} disabled={deleting}>
            Cancel
          </button>
          <button type="button" className="btn btn-danger" onClick={confirm} disabled={deleting}>
            {deleting ? 'Deleting…' : 'Delete task'}
          </button>
        </div>
      </div>
    </div>
  )
}
