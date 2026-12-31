import { useState } from 'react'
import AddStudentForm from './AddStudentForm'
import StudentCard from './StudentCard'

export default function Dashboard({
  students,
  filteredStudents,
  loading,
  error,
  searchQuery,
  onSearchChange,
  viewMode,
  onToggleView,
  onAddStudent,
  onDeleteStudent,
  onRetryFetch,
  allowMutations = false,
  user,
}) {
  const [showAddForm, setShowAddForm] = useState(true)

  const localStudentCount = students.filter((student) => student.isLocal).length

  return (
    <main className="dashboard">
      <section className="dashboard-header" aria-label="Dashboard overview">
        <div>
          <span className="dashboard-kicker">Your academic workspace</span>
          <h1 className="dashboard-title">Welcome back, {user?.name?.split(' ')[0] || 'Student'}.</h1>
          <p className="dashboard-subtitle">
            Stay on top of your studies, explore your student community, and turn your resources into progress.
          </p>
        </div>

        <div className="dashboard-stats">
          <div className="stat-card">
            <span className="stat-label">Total Students</span>
            <strong className="stat-value">{students.length}</strong>
          </div>
          <div className="stat-card">
            <span className="stat-label">Visible</span>
            <strong className="stat-value">{filteredStudents.length}</strong>
          </div>
          <div className="stat-card">
            <span className="stat-label">Added Locally</span>
            <strong className="stat-value">{localStudentCount}</strong>
          </div>
        </div>
      </section>

      <section className="productivity-grid" aria-label="Study overview">
        <article className="productivity-card productivity-card--accent">
          <span className="productivity-icon">✦</span>
          <div><small>AI study partner</small><strong>Ask anything from your notes</strong></div>
          <button type="button" onClick={() => window.dispatchEvent(new CustomEvent('scholarhub-open-assistant', { detail: 'chat' }))}>Open assistant →</button>
        </article>
        <article className="productivity-card">
          <span className="productivity-icon productivity-icon--cyan">▤</span>
          <div><small>Resource library</small><strong>{students.length} student records available</strong></div>
          <button type="button" onClick={() => window.dispatchEvent(new CustomEvent('scholarhub-open-assistant', { detail: 'documents' }))}>Manage documents →</button>
        </article>
        <article className="productivity-card">
          <span className="productivity-icon productivity-icon--green">↗</span>
          <div><small>Daily focus</small><strong>Small progress compounds</strong></div>
          <span className="progress-track"><span /></span>
        </article>
      </section>

      <section className="toolbar" aria-label="Search and view controls">
        <div className="search-wrapper">
          <span className="search-icon" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
          </span>
          <input
            type="search"
            className="search-input"
            aria-label="Search students"
            placeholder="Search by name, email, username, city, or department..."
            value={searchQuery}
            onChange={(event) => onSearchChange(event.target.value)}
          />
          {searchQuery && (
            <button
              type="button"
              className="search-clear-btn"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
            >
              ×
            </button>
          )}
        </div>

        <div className="toolbar-actions">
          <button
            type="button"
            className={`btn btn-secondary ${viewMode === 'list' ? 'btn-toggle-active' : ''}`}
            onClick={onToggleView}
            aria-pressed={viewMode === 'list'}
          >
            {viewMode === 'grid' ? (
              <>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <line x1="8" x2="21" y1="6" y2="6" />
                  <line x1="8" x2="21" y1="12" y2="12" />
                  <line x1="8" x2="21" y1="18" y2="18" />
                  <line x1="3" x2="3.01" y1="6" y2="6" />
                  <line x1="3" x2="3.01" y1="12" y2="12" />
                  <line x1="3" x2="3.01" y1="18" y2="18" />
                </svg>
                Switch to List View
              </>
            ) : (
              <>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect width="7" height="7" x="3" y="3" rx="1" />
                  <rect width="7" height="7" x="14" y="3" rx="1" />
                  <rect width="7" height="7" x="14" y="14" rx="1" />
                  <rect width="7" height="7" x="3" y="14" rx="1" />
                </svg>
                Switch to Grid View
              </>
            )}
          </button>

          {allowMutations && <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setShowAddForm((prev) => !prev)}
            aria-expanded={showAddForm}
          >
            {showAddForm ? 'Hide Add Form' : '+ Add Student'}
          </button>}
        </div>
      </section>

      {allowMutations && showAddForm && <AddStudentForm onAddStudent={onAddStudent} />}

      {loading ? (
        <div className="status-panel" role="status" aria-live="polite">
          <div className="spinner" aria-hidden="true" />
          <h2 className="status-title">Loading student records...</h2>
          <p className="status-text">
            Fetching student profiles from the external API.
          </p>
        </div>
      ) : error ? (
        <div className="status-panel status-panel-error" role="alert">
          <h2 className="status-title">Failed to load student data</h2>
          <p className="status-text">{error}</p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={onRetryFetch}
          >
            Try Again
          </button>
        </div>
      ) : filteredStudents.length === 0 ? (
        <div className="status-panel" role="status">
          <h2 className="status-title">
            {searchQuery
              ? 'No matching students found'
              : 'No students in the directory'}
          </h2>
          <p className="status-text">
            {searchQuery
              ? `No records matched "${searchQuery}". Try another keyword or clear your search filter.`
              : 'All student records were removed. Add a new student above or reload data from the API.'}
          </p>
          {searchQuery ? (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => onSearchChange('')}
            >
              Clear Search
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              onClick={onRetryFetch}
            >
              Reload API Data
            </button>
          )}
        </div>
      ) : (
        <section aria-label="Student list">
          <div className="results-meta">
            <span>
              Showing <strong>{filteredStudents.length}</strong> of{' '}
              <strong>{students.length}</strong> students
              {searchQuery ? ` matching "${searchQuery}"` : ''}
            </span>
            <span>
              Active layout: <strong>{viewMode === 'grid' ? 'Grid Cards' : 'Compact List'}</strong>
            </span>
          </div>

          <div
            className={viewMode === 'grid' ? 'students-grid' : 'students-list'}
            style={{ marginTop: '0.85rem' }}
          >
            {filteredStudents.map((student) => (
              <StudentCard
                key={student.id}
                student={student}
                viewMode={viewMode}
                onDelete={onDeleteStudent}
                allowDelete={allowMutations}
              />
            ))}
          </div>
        </section>
      )}
    </main>
  )
}
