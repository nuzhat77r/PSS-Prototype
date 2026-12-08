import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'

/** Demo credentials of the prototype (Login.html). */
const VALID_USERS = [
  { user: 'admin', pass: 'admin123' },
  { user: 'user', pass: 'pass' },
  { user: 'agent', pass: 'agent2025' },
  { user: 'pricing', pass: 'rules' },
]

export function isAuthenticated(): boolean {
  try {
    return sessionStorage.getItem('pss_authenticated') === 'true'
  } catch {
    return false
  }
}

/** Login.html: signs in against the demo users, then opens List of Rules. */
export function LoginPage() {
  const navigate = useNavigate()
  const [username, setUsername] = useState('admin')
  const [password, setPassword] = useState('admin123')
  const [error, setError] = useState<string | null>(null)
  const userRef = useRef<HTMLInputElement>(null)

  useEffect(() => userRef.current?.focus(), [])

  if (isAuthenticated()) return <Navigate to="/dashboard" replace />

  const attemptLogin = () => {
    const u = username.trim()
    const p = password.trim()
    if (!u || !p) {
      setError('Please fill in both fields')
      return
    }
    if (VALID_USERS.some((c) => c.user === u && c.pass === p)) {
      setError(null)
      sessionStorage.setItem('pss_authenticated', 'true')
      sessionStorage.setItem('pss_user', u)
      navigate('/dashboard', { replace: true })
    } else {
      setError('Incorrect username or password')
    }
  }

  const onEnter = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      attemptLogin()
    }
  }

  return (
    <div id="app_container" className="dz-page dz-Login">
      <div className="login_card">
        <div className="airline_logo">
          <span className="mdi mdi-airplane" />
          <div>
            <h1>US-Bangla PSS</h1>
            <span>pricing &amp; inventory</span>
          </div>
        </div>

        <div className="welcome_text">Welcome back</div>
        <div className="subhead">sign in to access Pricing Module</div>

        <div id="loginError" className="error_message" style={error ? { display: 'flex' } : undefined}>
          <span className="mdi mdi-alert-circle" />
          <span id="errorText">{error ?? 'Invalid credentials'}</span>
        </div>

        <div className="input_group">
          <label className="input_label">Username</label>
          <input
            ref={userRef}
            type="text"
            className="input_field"
            id="username"
            placeholder="e.g. admin or agent"
            autoComplete="off"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            onKeyDown={onEnter}
          />
        </div>

        <div className="input_group">
          <label className="input_label">Password</label>
          <input
            type="password"
            className="input_field"
            id="password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={onEnter}
          />
        </div>

        <button
          className="login_button"
          id="loginBtn"
          onClick={(e) => {
            e.preventDefault()
            attemptLogin()
          }}
        >
          <span className="mdi mdi-login" />
          Sign in
        </button>

        <div className="credentials_hint">
          <span className="mdi mdi-help-circle-outline" />
          <div className="hint_text">
            <strong>demo credentials</strong>
            <br />
            admin / admin123 or user / pass
          </div>
        </div>
        <div className="footer_note">&nbsp;</div>
      </div>
    </div>
  )
}
