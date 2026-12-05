import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { describeError } from '../utils/format'

export default function LoginPage() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  const { user, notice, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = location.state?.from || '/'

  if (user) return <Navigate to={from} replace />

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await login(username, password)
      navigate(from, { replace: true })
    } catch (error) {
      setError(error)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="login-page">
      <div className="login-card">
        <div className="login-mark" aria-hidden="true">
          🔐
        </div>
        <p className="login-eyebrow">Akun Anda, belanja lebih nyaman</p>
        <h1>Selamat datang</h1>
        <p className="login-subtitle">Masuk untuk melanjutkan ke toko.</p>
        {notice && (
          <p className="alert alert-info" role="status">
            {notice}
          </p>
        )}
        <form className="login-form" onSubmit={handleSubmit}>
          <label htmlFor="login-username">Username</label>
          <input
            id="login-username"
            name="username"
            value={username}
            autoComplete="username"
            autoFocus
            onChange={(event) => setUsername(event.target.value)}
            required
          />
          <label htmlFor="login-password">Password</label>
          <input
            id="login-password"
            name="password"
            type="password"
            value={password}
            autoComplete="current-password"
            onChange={(event) => setPassword(event.target.value)}
            required
          />
          {error && (
            <p className="alert alert-error" role="alert">
              {describeError(error)}
            </p>
          )}
          <button className="login-btn" type="submit" disabled={submitting}>
            {submitting ? 'Memeriksa...' : 'Masuk'}
          </button>
        </form>
        <div className="login-demo">
          <strong>Akun demo</strong>
          <span>budi, siti, atau admin</span>
          <span>Password: rahasia123</span>
        </div>
      </div>
    </section>
  )
}
