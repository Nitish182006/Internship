import { getAvatarPalette, getInitials } from '../utils/studentHelpers'

function formatWebsiteUrl(website) {
  if (!website) return ''
  return /^https?:\/\//i.test(website) ? website : `https://${website}`
}

export default function StudentCard({ student, viewMode = 'grid', onDelete, allowDelete = false }) {
  const palette = getAvatarPalette(student.id)
  const initials = getInitials(student.name)
  const city = student.address?.city || 'Remote Campus'
  const organization = student.company?.name || 'Independent Study'
  const cardClassName =
    viewMode === 'list' ? 'student-card student-card--list' : 'student-card'

  return (
    <article className={cardClassName}>
      <div className="student-card-top">
        <div className="student-identity">
          <div
            className="student-avatar"
            style={{
              backgroundColor: palette.background,
              color: palette.color,
            }}
            aria-hidden="true"
          >
            {initials}
          </div>
          <div>
            <h3 className="student-name">{student.name}</h3>
            <span className="student-username">
              @{student.username || 'student'}
            </span>
          </div>
        </div>

        <span
          className={`student-badge ${student.isLocal ? 'badge-local' : 'badge-api'}`}
        >
          {student.isLocal ? 'Added Locally' : 'API Record'}
        </span>
      </div>

      <ul className="student-details">
        <li className="student-detail-item">
          <span className="detail-icon" aria-hidden="true">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect width="20" height="16" x="2" y="4" rx="2" />
              <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
            </svg>
          </span>
          <a className="detail-link" href={`mailto:${student.email}`}>
            {student.email}
          </a>
        </li>

        <li className="student-detail-item">
          <span className="detail-icon" aria-hidden="true">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
            </svg>
          </span>
          <span className="detail-text">{student.phone || 'Not provided'}</span>
        </li>

        <li className="student-detail-item">
          <span className="detail-icon" aria-hidden="true">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
              <circle cx="12" cy="10" r="3" />
            </svg>
          </span>
          <span className="detail-text">{city}</span>
        </li>

        <li className="student-detail-item">
          <span className="detail-icon" aria-hidden="true">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z" />
              <path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2" />
              <path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2" />
            </svg>
          </span>
          <span className="detail-text">
            {organization}
            {student.website ? (
              <>
                {' · '}
                <a
                  className="detail-link"
                  href={formatWebsiteUrl(student.website)}
                  target="_blank"
                  rel="noreferrer"
                >
                  {student.website}
                </a>
              </>
            ) : null}
          </span>
        </li>
      </ul>

      <div className="student-card-footer">
        <span className="student-id-tag">ID #{student.id}</span>
        {allowDelete && <button
          type="button"
          className="btn btn-danger-ghost"
          onClick={() => onDelete(student.id)}
          aria-label={`Delete ${student.name}`}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 6h18" />
            <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
            <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
          </svg>
          Delete
        </button>}
      </div>
    </article>
  )
}
