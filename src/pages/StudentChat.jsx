import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import ChatWindow from '../components/ChatWindow'

export default function StudentChat() {
  const [phase, setPhase] = useState('finding') // 'finding' | 'chatting' | 'ended' | 'no-coaches'
  const [session, setSession] = useState(null)
  const [myProfile, setMyProfile] = useState(null)
  const [coachProfile, setCoachProfile] = useState(null)
  const navigate = useNavigate()
  const didInit = useRef(false)

  useEffect(() => {
    if (didInit.current) return
    didInit.current = true
    initSession()
  }, [])

  async function initSession() {
    try {
      // Get current auth user
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { navigate('/'); return }

      // Load my profile
      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single()

      if (!profile) { navigate('/'); return }
      setMyProfile(profile)

      // Check if there's already an active session for this student
      const { data: existingSession } = await supabase
        .from('sessions')
        .select('*, coach:coach_id(*)')
        .eq('student_id', user.id)
        .eq('status', 'active')
        .single()

      if (existingSession) {
        setSession(existingSession)
        setCoachProfile(existingSession.coach)
        setPhase('chatting')
        return
      }

      // Find a random available coach
      const { data: availableCoaches } = await supabase
        .from('profiles')
        .select('*')
        .eq('role', 'coach')
        .eq('is_available', true)

      if (!availableCoaches || availableCoaches.length === 0) {
        setPhase('no-coaches')
        return
      }

      // Pick randomly
      const coach = availableCoaches[Math.floor(Math.random() * availableCoaches.length)]

      // Create the session
      const { data: newSession, error: sessionError } = await supabase
        .from('sessions')
        .insert({
          student_id: user.id,
          coach_id: coach.id,
          status: 'active',
        })
        .select()
        .single()

      if (sessionError) throw sessionError

      setSession(newSession)
      setCoachProfile(coach)
      setPhase('chatting')

    } catch (err) {
      console.error('Session init error:', err)
      setPhase('no-coaches')
    }
  }

  async function endSession() {
    if (!session) return
    await supabase
      .from('sessions')
      .update({ status: 'ended', ended_at: new Date().toISOString() })
      .eq('id', session.id)
    setPhase('ended')
  }

  // ── WAITING / FINDING ────────────────────────────────────────────────────
  if (phase === 'finding') {
    return (
      <div className="chat-layout">
        <div className="chat-header">
          <div style={{ fontFamily: "'Instrument Serif', serif", fontSize: 20, fontStyle: 'italic', color: 'white' }}>
            Unstuck
          </div>
        </div>
        <div className="waiting-screen">
          <div className="waiting-pulse">💬</div>
          <div className="waiting-title">Finding you a coach…</div>
          <p className="waiting-sub">
            We're matching you with an available peer coach right now.
            This usually takes just a few seconds.
          </p>
        </div>
      </div>
    )
  }

  // ── NO COACHES AVAILABLE ────────────────────────────────────────────────
  if (phase === 'no-coaches') {
    return (
      <div className="chat-layout">
        <div className="chat-header">
          <div style={{ fontFamily: "'Instrument Serif', serif", fontSize: 20, fontStyle: 'italic', color: 'white' }}>
            Unstuck
          </div>
        </div>
        <div className="waiting-screen">
          <div className="waiting-pulse">🌙</div>
          <div className="waiting-title">No coaches available right now</div>
          <p className="waiting-sub">
            All our peer coaches are offline at the moment.
            Check back soon — coaches are typically available after school hours.
          </p>
          <div style={{ marginTop: 28 }}>
            <button className="btn btn-primary" onClick={initSession}>
              Try again
            </button>
          </div>
        </div>
      </div>
    )
  }

  // ── SESSION ENDED ────────────────────────────────────────────────────────
  if (phase === 'ended') {
    return (
      <div className="chat-layout">
        <div className="chat-header">
          <div style={{ fontFamily: "'Instrument Serif', serif", fontSize: 20, fontStyle: 'italic', color: 'white' }}>
            Unstuck
          </div>
        </div>
        <div className="ended-screen">
          <div style={{ fontSize: 48, marginBottom: 16 }}>✦</div>
          <div className="waiting-title">Session complete</div>
          <p className="waiting-sub" style={{ marginBottom: 28 }}>
            Thanks for using UNSTUCK. You can start a new session anytime
            — a coach will be here when you need one.
          </p>
          <button className="btn btn-primary" onClick={() => { setPhase('finding'); didInit.current = false; initSession(); }}>
            Start a new session
          </button>
        </div>
      </div>
    )
  }

  // ── ACTIVE CHAT ──────────────────────────────────────────────────────────
  return (
    <div className="chat-layout">
      <div className="chat-header">
        <div className="chat-header-avatar">
          {coachProfile?.username?.[0]?.toUpperCase() || 'C'}
        </div>
        <div className="chat-header-info">
          <div className="chat-header-name">{coachProfile?.username || 'Your coach'}</div>
          <div className="chat-header-status">● Connected — Peer Coach</div>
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

      {session && myProfile && (
        <ChatWindow
          sessionId={session.id}
          myId={myProfile.id}
          myUsername={myProfile.username}
          otherUsername={coachProfile?.username || 'Coach'}
        />
      )}
    </div>
  )
}
