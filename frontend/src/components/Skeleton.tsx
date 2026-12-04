/** Loading placeholder shown on first fetch, before any data arrives. */
export default function Skeleton() {
  return (
    <ul className="task-list" role="list" aria-busy="true" aria-label="Loading tasks">
      {[0, 1, 2, 3].map(i => (
        <li key={i} className="task-row skeleton-row">
          <span className="skel skel-circle" />
          <div className="skel-lines">
            <span className="skel skel-line" />
            <span className="skel skel-line short" />
          </div>
        </li>
      ))}
    </ul>
  )
}
