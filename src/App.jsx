import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useState, useEffect } from 'react'
import { supabase } from './lib/supabase'
import Landing from './pages/Landing'
import StudentChat from './pages/StudentChat'
import CoachLogin from './pages/CoachLogin'
import CoachDashboard from './pages/CoachDashboard'
import CoachChat from './pages/CoachChat'

export default function App() {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Check for existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null)
      if (session?.user) loadProfile(session.user.id)
      else setLoading(false)
    })

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
      if (session?.user) loadProfile(session.user.id)
      else { setProfile(null); setLoading(false) }
    })

    return () => subscription.unsubscribe()
  }, [])

  async function loadProfile(userId) {
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single()
    setProfile(data)
    setLoading(false)
  }

  if (loading) return <LoadingScreen />

  return (
    <BrowserRouter>
      <Routes>
        {/* Student routes — no login required */}
        <Route path="/" element={<Landing />} />
        <Route path="/chat" element={<StudentChat />} />

        {/* Coach routes — require coach login */}
        <Route path="/coach" element={<CoachLogin profile={profile} />} />
        <Route
          path="/coach/dashboard"
          element={
            profile?.role === 'coach'
              ? <CoachDashboard profile={profile} />
              : <Navigate to="/coach" replace />
          }
        />
        <Route
          path="/coach/chat/:sessionId"
          element={
            profile?.role === 'coach'
              ? <CoachChat profile={profile} />
              : <Navigate to="/coach" replace />
          }
        />

        {/* Catch-all */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

function LoadingScreen() {
  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: '#0D6E6E'
    }}>
      <div style={{ textAlign: 'center' }}>
        <div style={{
          width: 48, height: 48, border: '3px solid rgba(255,255,255,0.2)',
          borderTop: '3px solid white', borderRadius: '50%',
          animation: 'spin 0.8s linear infinite', margin: '0 auto 16px'
        }} />
        <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
        <p style={{ color: 'rgba(255,255,255,0.7)', fontFamily: 'system-ui', fontSize: 14 }}>
          Loading UNSTUCK...
        </p>
      </div>
    </div>
  )
}
