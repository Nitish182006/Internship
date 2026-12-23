const CURRENT_YEAR = new Date().getFullYear()

export default function Footer({ totalStudents, visibleStudents }) {
  return (
    <footer className="footer">
      <div className="footer-inner">
        <span>
          &copy; {CURRENT_YEAR} ScholarHub &middot; Built with React &amp; Vite
        </span>

        <div className="footer-links">
          <span>
            Displaying {visibleStudents} of {totalStudents} students
          </span>
          <a
            className="footer-api-link"
            href="https://jsonplaceholder.typicode.com/users"
            target="_blank"
            rel="noreferrer"
          >
            JSONPlaceholder Users API
          </a>
        </div>
      </div>
    </footer>
  )
}
