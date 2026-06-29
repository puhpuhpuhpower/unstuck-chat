import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'

export default function CoachLogin({ profile }) {
  const [mode, setMode] = useState('login') // 'login' | 'signup'
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  // Already logged in as coach
  if (profile?.role === 'coach') {
    navigate('/coach/dashboard')
    return null
  }

  async function handleLogin(e) {
    e.preventDefault()
    setError('')
    if (!username.trim() || !password) { setError('Please fill in all fields.'); return }
    setLoading(true)

    try {
      // Coaches log in with email = username@unstuck.coach (internal convention)
      const email = `${username.trim().toLowerCase()}@unstuck.coach`
      const { error: authError } = await supabase.auth.signInWithPassword({ email, password })
      if (authError) { setError('Incorrect username or password.'); setLoading(false); return }
      navigate('/coach/dashboard')
    } catch (err) {
      setError('Something went wrong. Please try again.')
      setLoading(false)
    }
  }

  async function handleSignup(e) {
    e.preventDefault()
    setError('')
    if (!username.trim() || !password) { setError('Please fill in all fields.'); return }
    if (password.length < 8) { setError('Password must be at least 8 characters.'); return }
    setLoading(true)

    try {
      const email = `${username.trim().toLowerCase()}@unstuck.coach`
      const { data: authData, error: authError } = await supabase.auth.signUp({ email, password })
      if (authError) {
        if (authError.message.includes('already registered')) {
          setError('That username is already taken.')
        } else {
          setError(authError.message)
        }
        setLoading(false)
        return
      }

      // Create coach profile
      const { error: profileError } = await supabase
        .from('profiles')
        .insert({
          id: authData.user.id,
          username: username.trim(),
          role: 'coach',
          is_available: false,
        })

      if (profileError?.code === '23505') {
        setError('That username is already taken.')
        setLoading(false)
        return
      }
      if (profileError) throw profileError

      navigate('/coach/dashboard')
    } catch (err) {
      console.error(err)
      setError('Something went wrong. Please try again.')
      setLoading(false)
    }
  }

  return (
    <div className="landing">
      <div className="landing-card">
        <div className="landing-logo" style={{ marginBottom: 4 }}>
          Un<span>stuck</span>
        </div>
        <div className="landing-tagline">Peer Coach Portal</div>

        {/* Tab toggle */}
        <div style={{
          display: 'flex',
          background: 'var(--slate-light)',
          borderRadius: 10,
          padding: 4,
          marginBottom: 24,
          gap: 4,
        }}>
          {['login', 'signup'].map(m => (
            <button
              key={m}
              onClick={() => { setMode(m); setError('') }}
              style={{
                flex: 1,
                padding: '9px 0',
                borderRadius: 7,
                border: 'none',
                cursor: 'pointer',
                fontSize: 14,
                fontWeight: 600,
                fontFamily: "'DM Sans', sans-serif",
                background: mode === m ? 'white' : 'transparent',
                color: mode === m ? 'var(--teal)' : 'var(--slate-mid)',
                boxShadow: mode === m ? '0 1px 4px rgba(0,0,0,0.08)' : 'none',
                transition: 'all 0.15s',
              }}
            >
              {m === 'login' ? 'Log in' : 'Create account'}
            </button>
          ))}
        </div>

        <form onSubmit={mode === 'login' ? handleLogin : handleSignup}>
          <div style={{ marginBottom: 12 }}>
            <div className="landing-label">Coach username</div>
            <input
              className="input"
              value={username}
              onChange={e => setUsername(e.target.value)}
              placeholder="Your coach username"
              autoComplete="username"
              autoFocus
            />
          </div>
          <div style={{ marginBottom: 20 }}>
            <div className="landing-label">Password</div>
            <input
              className="input"
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder={mode === 'signup' ? 'Create a password (8+ characters)' : 'Your password'}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            />
          </div>

          {error && <div className="error-msg">{error}</div>}

          <button
            className="btn btn-primary btn-full"
            type="submit"
            disabled={loading}
          >
            {loading
              ? (mode === 'login' ? 'Logging in…' : 'Creating account…')
              : (mode === 'login' ? 'Log in →' : 'Create account →')
            }
          </button>
        </form>

        <div className="divider" />
        <div className="coach-link">
          <Link to="/">← Back to student portal</Link>
        </div>
      </div>
    </div>
  )
}
