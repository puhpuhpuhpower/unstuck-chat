import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import ChatWindow from '../components/ChatWindow'

export default function CoachChat({ profile }) {
  const { sessionId } = useParams()
  const [session, setSession] = useState(null)
  const [studentProfile, setStudentProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [ended, setEnded] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    loadSession()

    // Listen for session status changes (e.g. student ends session)
    const subscription = supabase
      .channel(`session-status-${sessionId}`)
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'sessions',
        filter: `id=eq.${sessionId}`,
      }, (payload) => {
        if (payload.new.status === 'ended') setEnded(true)
      })
      .subscribe()

    return () => subscription.unsubscribe()
  }, [sessionId])

  async function loadSession() {
    const { data, error } = await supabase
      .from('sessions')
      .select('*, student:student_id(*)')
      .eq('id', sessionId)
      .eq('coach_id', profile.id) // Security: coach can only access their own sessions
      .single()

    if (error || !data) { navigate('/coach/dashboard'); return }

    setSession(data)
    setStudentProfile(data.student)
    if (data.status === 'ended') setEnded(true)
    setLoading(false)
  }

  async function endSession() {
    await supabase
      .from('sessions')
      .update({ status: 'ended', ended_at: new Date().toISOString() })
      .eq('id', sessionId)
    setEnded(true)
  }

  if (loading) {
    return (
      <div className="chat-layout">
        <div className="chat-header">
          <div style={{ color: 'white', fontFamily: "'Instrument Serif', serif", fontSize: 18, fontStyle: 'italic' }}>
            Unstuck
          </div>
        </div>
        <div className="waiting-screen">
          <p style={{ color: 'var(--slate-mid)' }}>Loading session…</p>
        </div>
      </div>
    )
  }

  if (ended) {
    return (
      <div className="chat-layout">
        <div className="chat-header">
          <Link to="/coach/dashboard" style={{ color: 'rgba(255,255,255,0.7)', textDecoration: 'none', fontSize: 14 }}>
            ← Dashboard
          </Link>
        </div>
        <div className="ended-screen">
          <div style={{ fontSize: 40, marginBottom: 16 }}>✦</div>
          <div className="waiting-title">Session ended</div>
          <p className="waiting-sub" style={{ marginBottom: 24 }}>
            Great work. This session with {studentProfile?.username || 'your student'} has ended.
          </p>
          <Link to="/coach/dashboard" className="btn btn-primary">
            Back to dashboard
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="chat-layout">
      <div className="chat-header">
        <Link
          to="/coach/dashboard"
          style={{ color: 'rgba(255,255,255,0.6)', textDecoration: 'none', fontSize: 20, marginRight: 4 }}
        >
          ‹
        </Link>
        <div className="chat-header-avatar">
          {studentProfile?.username?.[0]?.toUpperCase() || 'S'}
        </div>
        <div className="chat-header-info">
          <div className="chat-header-name">
            {studentProfile?.username || 'Anonymous Student'}
          </div>
          <div className="chat-header-status">● Active session</div>
        </div>
        <button
          onClick={endSession}
          style={{
            background: 'rgba(255,255,255,0.1)',
            border: 'none',
            color: 'rgba(255,255,255,0.7)',
            padding: '6px 12px',
            borderRadius: 8,
            cursor: 'pointer',
            fontSize: 13,
          }}
        >
          End session
        </button>
      </div>

      {session && (
        <ChatWindow
          sessionId={session.id}
          myId={profile.id}
          myUsername={profile.username}
          otherUsername={studentProfile?.username || 'Student'}
        />
      )}
    </div>
  )
}
