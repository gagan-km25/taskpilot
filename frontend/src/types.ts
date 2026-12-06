export type Status = 'todo' | 'in_progress' | 'done'
export type Priority = 'low' | 'medium' | 'high'

export interface Task {
  id: number
  title: string
  /** Optional free-text details; empty string when absent. */
  description: string
  priority: Priority
  status: Status
  due_date: string | null
  created_at: string
  updated_at: string
}

export interface Stats {
  total: number
  todo: number
  in_progress: number
  done: number
}

/** Partial update payload — absent fields keep their stored value. */
export interface TaskInput {
  title?: string
  description?: string
  priority?: Priority
  status?: Status
  /** YYYY-MM-DD, or empty string to clear the date. */
  due_date?: string
}

/** Create payload — title is required (the modal enforces it client-side). */
export interface CreateTaskInput extends TaskInput {
  title: string
}
