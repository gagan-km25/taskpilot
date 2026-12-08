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
  /** YYYY-MM-DD; omit to preserve the stored date (the API rejects ""). */
  due_date?: string
}

/** Create payload — title and due_date are required (the modal enforces both). */
export interface CreateTaskInput extends TaskInput {
  title: string
  due_date: string
}
