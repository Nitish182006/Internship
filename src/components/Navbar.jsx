export default function Navbar({
  totalStudents,
  viewMode,
  onToggleView,
  onRefresh,
  loading,
  user,
  onLogout,
}) {
  return (
    <header className="navbar">
      <div className="navbar-inner">
        <div className="navbar-brand">
          <span className="brand-logo" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
              <path d="M6 12v5c3 3 9 3 12 0v-5" />
            </svg>
          </span>
          <div>
            <p className="brand-title">ScholarHub</p>
            <p className="brand-subtitle">Student Directory &amp; Roster</p>
          </div>
        </div>

        <nav className="navbar-actions" aria-label="Primary actions">
          <span className="nav-stat-pill" aria-live="polite">
            <span className="nav-stat-dot" aria-hidden="true" />
            {totalStudents} {totalStudents === 1 ? 'Student' : 'Students'}
          </span>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={onToggleView}
          >
            {viewMode === 'grid' ? 'List View' : 'Grid View'}
          </button>

          <button
            type="button"
            className="btn btn-primary"
            onClick={onRefresh}
            disabled={loading}
          >
            {loading ? 'Refreshing...' : 'Reload API'}
          </button>
          {user && (
            <button type="button" className="btn btn-secondary" onClick={onLogout} title={user.email}>
              {user.name} · Logout
            </button>
          )}
        </nav>
      </div>
    </header>
  )
}
