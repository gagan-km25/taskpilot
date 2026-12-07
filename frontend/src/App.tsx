import { useEffect, useState } from 'react'
import { api, errorMessage } from './api'
import ConfirmDialog from './components/ConfirmDialog'
import EmptyState from './components/EmptyState'
import ErrorBanner from './components/ErrorBanner'
import FilterBar from './components/FilterBar'
import Skeleton from './components/Skeleton'
import StatsBar from './components/StatsBar'
import TaskList from './components/TaskList'
import TaskModal from './components/TaskModal'
import { LogoMark, PlusIcon } from './components/icons'
import type { CreateTaskInput, Stats, Task } from './types'

const SEARCH_DEBOUNCE_MS = 300

/** Which task the add/edit modal is open for; 'new' = create mode. */
type ModalState = 'new' | Task | null

export default function App() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [stats, setStats] = useState<Stats | null>(null)

  const [statusFilter, setStatusFilter] = useState('')
  const [priorityFilter, setPriorityFilter] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [searchQuery, setSearchQuery] = useState('')

  const [loading, setLoading] = useState(true)
  const [hasLoaded, setHasLoaded] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Bumped after every mutation so both list and stats refetch.
  const [reloadKey, setReloadKey] = useState(0)

  const [modal, setModal] = useState<ModalState>(null)
  const [pendingDelete, setPendingDelete] = useState<Task | null>(null)
  const [togglingId, setTogglingId] = useState<number | null>(null)

  // Debounce the search box: typing updates the input instantly, the API
  // call follows 300ms later.
  useEffect(() => {
    const timer = setTimeout(() => setSearchQuery(searchInput.trim()), SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [searchInput])

  const filtersActive = statusFilter !== '' || priorityFilter !== '' || searchQuery !== ''

  // List fetch: runs on mount, on every filter change, and after mutations.
  // In-flight requests are aborted so a slow earlier response can never
  // overwrite a newer one.
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    api.listTasks(
      {
        status: statusFilter || undefined,
        priority: priorityFilter || undefined,
        q: searchQuery || undefined,
      },
      controller.signal,
    )
      .then(list => {
        setTasks(list)
        setError(null)
        setHasLoaded(true)
      })
      .catch(err => {
        if (err instanceof DOMException && err.name === 'AbortError') return
        setError(errorMessage(err))
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [statusFilter, priorityFilter, searchQuery, reloadKey])

  // Stats fetch: on mount and after mutations. Filter changes don't affect
  // the global stats, so they are not a dependency.
  useEffect(() => {
    api
      .getStats()
      .then(setStats)
      .catch(() => {
        // Tiles fall back to dashes; a total backend outage is reported by
        // the list fetch, which shares the banner.
      })
  }, [reloadKey])

  const refresh = () => setReloadKey(k => k + 1)

  const handleToggle = async (task: Task) => {
    setTogglingId(task.id)
    try {
      await api.updateTask(task.id, { status: task.status === 'done' ? 'todo' : 'done' })
      setError(null)
      refresh()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setTogglingId(null)
    }
  }

  // Called by the modal. Resolves only on success — the modal closes itself
  // through the App state change; on failure the rejection reaches the modal,
  // which shows it inline.
  const handleSave = async (input: CreateTaskInput) => {
    if (modal === null) return
    if (modal === 'new') {
      await api.createTask(input)
    } else {
      await api.updateTask(modal.id, input)
    }
    setModal(null)
    setError(null)
    refresh()
  }

  const handleConfirmDelete = async () => {
    if (pendingDelete === null) return
    try {
      await api.deleteTask(pendingDelete.id)
      setPendingDelete(null)
      setError(null)
      refresh()
    } catch (err) {
      setPendingDelete(null)
      setError(errorMessage(err))
    }
  }

  const clearFilters = () => {
    setStatusFilter('')
    setPriorityFilter('')
    setSearchInput('')
    setSearchQuery('')
  }

  const showList = tasks.length > 0 || (hasLoaded && loading)

  return (
    <div className="app">
      <div className="container">
        <header className="app-header">
          <div className="brand">
            <span className="brand-logo">
              <LogoMark />
            </span>
            <h1>TaskPilot — Personal Task Tracker</h1>
          </div>
          <button type="button" className="btn btn-primary" onClick={() => setModal('new')}>
            <PlusIcon />
            New task
          </button>
        </header>

        <StatsBar stats={stats} />

        <FilterBar
          statusFilter={statusFilter}
          priorityFilter={priorityFilter}
          searchInput={searchInput}
          onStatusChange={setStatusFilter}
          onPriorityChange={setPriorityFilter}
          onSearchChange={setSearchInput}
        />

        <main className="task-area">
          {error && <ErrorBanner message={error} onRetry={refresh} />}
          {!loading && !error && tasks.length === 0 ? (
            <EmptyState
              filtersActive={filtersActive}
              onAdd={() => setModal('new')}
              onClearFilters={clearFilters}
            />
          ) : showList ? (
            <TaskList
              tasks={tasks}
              togglingId={togglingId}
              onToggle={handleToggle}
              onEdit={t => setModal(t)}
              onDelete={t => setPendingDelete(t)}
            />
          ) : (
            <Skeleton />
          )}
        </main>
      </div>

      {modal && (
        <TaskModal task={modal === 'new' ? null : modal} onClose={() => setModal(null)} onSubmit={handleSave} />
      )}
      {pendingDelete && (
        <ConfirmDialog
          task={pendingDelete}
          onClose={() => setPendingDelete(null)}
          onConfirm={handleConfirmDelete}
        />
      )}
    </div>
  )
}
