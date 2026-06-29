import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'

// Fun anonymous username combos - feels personal without being identifying
const ADJECTIVES = ['Quiet','Swift','Bright','Calm','Bold','Kind','Clear','Steady','Warm','Gentle','Brave','Still']
const NOUNS = ['River','Cedar','Falcon','Maple','Ember','Cloud','Stone','Willow','Sparrow','Ocean','Valley','Forest']

function generateUsername() {
  const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)]
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)]
  const num = Math.floor(Math.random() * 90) + 10
  return `${adj}${noun}${num}`
}

export default function Landing() {
  const [username, setUsername] = useState(generateUsername())
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  async function handleStart() {
    setError('')
    if (!username.trim()) { setError('Please enter a username.'); return }
    if (username.trim().length < 3) { setError('Username must be at least 3 characters.'); return }

    setLoading(true)
    try {
      // Sign in anonymously via Supabase Auth
      const { data: authData, error: authError } = await supabase.auth.signInAnonymously()
      if (authError) throw authError

      const userId = authData.user.id

      // Create their profile
      const { error: profileError } = await supabase
        .from('profiles')
        .insert({
          id: userId,
          username: username.trim(),
          role: 'student',
          is_available: false,
        })

      // Username taken — try again
      if (profileError?.code === '23505') {
        setError('That username is taken. Try the one we suggested or make your own.')
        setLoading(false)
        return
      }
      if (profileError) throw profileError

      navigate('/chat')
    } catch (err) {
      console.error(err)
      setError('Something went wrong. Please try again.')
      setLoading(false)
    }
  }

  return (
    <div className="landing">
      <div className="landing-card">
        {/* Logo */}
        <div className="landing-logo">
          Un<span>stuck</span>
        </div>
        <div className="landing-tagline">
          Confidential peer coaching for when you're stuck
        </div>

        {/* Promises */}
        <ul className="promise-list">
          <li>Your real name is never used or stored</li>
          <li>Your parents and school are not notified</li>
          <li>Conversations are private between you and your coach</li>
        </ul>

        <div className="divider" />

        {/* Username */}
        <div className="landing-label">Your anonymous name</div>
        <div style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
          <input
            className="input"
            value={username}
            onChange={e => setUsername(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleStart()}
            placeholder="e.g. QuietRiver42"
            maxLength={30}
          />
          <button
            className="btn btn-ghost"
            onClick={() => setUsername(generateUsername())}
            title="Generate new name"
            style={{ padding: '12px 14px', flexShrink: 0 }}
          >
            🎲
          </button>
        </div>
        <p style={{ fontSize: 12, color: 'var(--slate-mid)', marginBottom: 20 }}>
          We suggested one for you — or make your own. This is how your coach will know you.
        </p>

        {error && <div className="error-msg">{error}</div>}

        <button
          className="btn btn-primary btn-full"
          onClick={handleStart}
          disabled={loading || !username.trim()}
        >
          {loading ? 'Getting you a coach…' : 'Start chatting →'}
        </button>

        <div className="divider" />
        <div className="coach-link">
          Are you a peer coach? <Link to="/coach">Coach login →</Link>
        </div>
      </div>
    </div>
  )
}
