import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'

export default function CoachDashboard({ profile }) {
  const [sessions, setSessions] = useState([])
  const [isAvailable, setIsAvailable] = useState(profile?.is_available || false)
  const [loading, setLoading] = useState(true)
  const [togglingAvailability, setTogglingAvailability] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    loadSessions()

    // Real-time: new sessions assigned to this coach
    const subscription = supabase
      .channel('coach-sessions')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'sessions',
        filter: `coach_id=eq.${profile.id}`,
      }, () => {
        loadSessions()
      })
      .subscribe()

    return () => subscription.unsubscribe()
  }, [profile.id])

  async function loadSessions() {
    const { data } = await supabase
      .from('sessions')
      .select(`
        *,
        student:student_id ( username )
      `)
      .eq('coach_id', profile.id)
      .eq('status', 'active')
      .order('created_at', { ascending: false })

    setSessions(data || [])
    setLoading(false)
  }

  async function toggleAvailability() {
    setTogglingAvailability(true)
    const newVal = !isAvailable
    const { error } = await supabase
      .from('profiles')
      .update({ is_available: newVal })
      .eq('id', profile.id)

    if (!error) setIsAvailable(newVal)
    setTogglingAvailability(false)
  }

  async function signOut() {
    await supabase.auth.signOut()
    navigate('/coach')
  }

  function timeAgo(dateString) {
    const diff = Date.now() - new Date(dateString).getTime()
    const mins = Math.floor(diff / 60000)
    if (mins < 1) return 'Just now'
    if (mins < 60) return `${mins}m ago`
    const hrs = Math.floor(mins / 60)
    if (hrs < 24) return `${hrs}h ago`
    return `${Math.floor(hrs / 24)}d ago`
  }

  return (
    <div className="dashboard-layout">
      {/* Nav */}
      <div className="dashboard-nav">
        <div className="logo"><span>Un</span>stuck</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <span style={{ color: 'var(--teal-mid)', fontSize: 14 }}>
            Coach: <strong style={{ color: 'white' }}>{profile.username}</strong>
          </span>
          <button
            className="btn btn-ghost"
            onClick={signOut}
            style={{ fontSize: 13, padding: '8px 16px', color: 'rgba(255,255,255,0.7)', borderColor: 'rgba(255,255,255,0.2)' }}
          >
            Sign out
          </button>
        </div>
      </div>

      <div className="dashboard-body">
        {/* Availability toggle */}
        <button
          className={`availability-toggle ${isAvailable ? 'available' : ''}`}
          onClick={toggleAvailability}
          disabled={togglingAvailability}
        >
          <div className="toggle-dot" />
          {togglingAvailability
            ? 'Updating…'
            : isAvailable
              ? 'You\'re available — students can find you'
              : 'You\'re offline — toggle to go available'
          }
        </button>

        {/* Active sessions */}
        <h2>
          Active Sessions
          {sessions.length > 0 && (
            <span style={{
              fontSize: 16, fontFamily: "'DM Sans', sans-serif",
              background: 'var(--teal)', color: 'white',
              borderRadius: 20, padding: '2px 10px',
              marginLeft: 12, verticalAlign: 'middle',
            }}>
              {sessions.length}
            </span>
          )}
        </h2>

        {loading ? (
          <div className="empty-state">
            <p>Loading your sessions…</p>
          </div>
        ) : sessions.length === 0 ? (
          <div className="empty-state">
            <div className="emoji">💬</div>
            <p>
              {isAvailable
                ? 'No active sessions right now. Students will be matched to you automatically when they connect.'
                : 'You\'re currently offline. Toggle your availability above to start receiving students.'
              }
            </p>
          </div>
        ) : (
          sessions.map(session => (
            <Link
              key={session.id}
              to={`/coach/chat/${session.id}`}
              className="session-card"
            >
              <div className="avatar">
                {session.student?.username?.[0]?.toUpperCase() || 'S'}
              </div>
              <div className="info">
                <div className="student-name">
                  {session.student?.username || 'Anonymous Student'}
                </div>
                <div className="session-time">
                  Session started {timeAgo(session.created_at)}
                </div>
              </div>
              <div style={{ color: 'var(--teal)', fontSize: 20 }}>→</div>
            </Link>
          ))
        )}

        {/* Past sessions (ended) */}
        <PastSessions coachId={profile.id} />
      </div>
    </div>
  )
}

function PastSessions({ coachId }) {
  const [past, setPast] = useState([])
  const [show, setShow] = useState(false)
  const [loading, setLoading] = useState(false)

  async function loadPast() {
    setLoading(true)
    const { data } = await supabase
      .from('sessions')
      .select('*, student:student_id(username)')
      .eq('coach_id', coachId)
      .eq('status', 'ended')
      .order('ended_at', { ascending: false })
      .limit(20)
    setPast(data || [])
    setLoading(false)
    setShow(true)
  }

  if (!show) {
    return (
      <div style={{ marginTop: 32 }}>
        <button
          className="btn btn-ghost"
          onClick={loadPast}
          style={{ fontSize: 13 }}
        >
          View past sessions
        </button>
      </div>
    )
  }

  if (loading) return <p style={{ color: 'var(--slate-mid)', marginTop: 24 }}>Loading…</p>

  if (past.length === 0) return null

  return (
    <div style={{ marginTop: 36 }}>
      <h2 style={{ fontSize: 20, marginBottom: 16 }}>Past Sessions</h2>
      {past.map(s => (
        <div key={s.id} style={{
          padding: '14px 16px',
          background: 'white',
          border: '1px solid var(--border)',
          borderRadius: 10,
          marginBottom: 8,
          display: 'flex',
          justifyContent: 'space-between',
          color: 'var(--slate-mid)',
          fontSize: 14,
        }}>
          <span>{s.student?.username || 'Anonymous'}</span>
          <span>{s.ended_at ? new Date(s.ended_at).toLocaleDateString() : '—'}</span>
        </div>
      ))}
    </div>
  )
}
