import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

export default function LoginPage() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (user) {
    return <Navigate to={user.role === 'admin' ? '/admin' : '/dashboard'} replace />
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const authenticatedUser = await login(email.trim(), password)
      const requestedPath = location.state?.from?.pathname
      if (requestedPath && requestedPath !== '/login') {
        navigate(requestedPath, { replace: true })
      } else {
        navigate(authenticatedUser.role === 'admin' ? '/admin' : '/dashboard', {
          replace: true,
        })
      }
    } catch (loginError) {
      setError(loginError.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="login-page">
      <section className="login-card" aria-labelledby="login-title">
        <div className="login-brand">
          <span className="brand-logo" aria-hidden="true">SH</span>
          <div>
            <p className="brand-title">ScholarHub</p>
            <p className="brand-subtitle">Secure Student Directory</p>
          </div>
        </div>

        <h1 id="login-title" className="login-title">Sign in</h1>
        <p className="login-subtitle">Use your email and password to continue.</p>

        <form className="login-form" onSubmit={handleSubmit}>
          {error && <div className="login-error" role="alert">{error}</div>}
          <div className="form-field">
            <label className="form-label" htmlFor="login-email">Email address</label>
            <input
              id="login-email"
              className="form-input"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              required
            />
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="login-password">Password</label>
            <input
              id="login-password"
              className="form-input"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
            />
          </div>
          <button className="btn btn-primary login-submit" type="submit" disabled={submitting}>
            {submitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <div className="demo-accounts">
          <strong>Demo accounts</strong>
          <span>Admin: admin@scholarhub.com / Admin123!</span>
          <span>Student: student@scholarhub.com / Student123!</span>
        </div>
      </section>
    </main>
  )
}
