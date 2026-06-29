import { useState, useEffect, useRef, useCallback } from 'react'
import { supabase } from '../lib/supabase'

// Send icon SVG
const SendIcon = () => (
  <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/>
  </svg>
)

export default function ChatWindow({ sessionId, myId, myUsername, otherUsername }) {
  const [messages, setMessages] = useState([])
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [isTyping, setIsTyping] = useState(false)
  const bottomRef = useRef(null)
  const textareaRef = useRef(null)
  const typingTimeoutRef = useRef(null)

  // Load messages and set up real-time subscription
  useEffect(() => {
    loadMessages()

    // Subscribe to new messages in this session only
    const channel = supabase
      .channel(`chat-${sessionId}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `session_id=eq.${sessionId}`,
      }, (payload) => {
        setMessages(prev => {
          // Avoid duplicates
          if (prev.find(m => m.id === payload.new.id)) return prev
          return [...prev, payload.new]
        })
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current)
    }
  }, [sessionId])

  // Scroll to bottom when messages arrive
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isTyping])

  async function loadMessages() {
    const { data } = await supabase
      .from('messages')
      .select('*')
      .eq('session_id', sessionId)
      .order('sent_at', { ascending: true })

    setMessages(data || [])
  }

  async function sendMessage() {
    const content = text.trim()
    if (!content || sending) return

    setText('')
    setSending(true)

    // Resize textarea
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
    }

    const { error } = await supabase
      .from('messages')
      .insert({
        session_id: sessionId,
        sender_id: myId,
        content,
      })

    if (error) {
      console.error('Send error:', error)
      setText(content) // restore on error
    }

    setSending(false)
    textareaRef.current?.focus()
  }

  function handleKeyDown(e) {
    // Send on Enter, newline on Shift+Enter
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  function handleInput(e) {
    setText(e.target.value)
    // Auto-resize textarea
    e.target.style.height = 'auto'
    e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px'
  }

  // Group messages by sender for bubble grouping
  function groupMessages(msgs) {
    const groups = []
    let currentGroup = null

    msgs.forEach((msg, i) => {
      const isMe = msg.sender_id === myId
      if (!currentGroup || currentGroup.isMe !== isMe) {
        currentGroup = { isMe, messages: [msg] }
        groups.push(currentGroup)
      } else {
        currentGroup.messages.push(msg)
      }
    })
    return groups
  }

  function formatTime(dateStr) {
    return new Date(dateStr).toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
    })
  }

  function formatDate(dateStr) {
    const d = new Date(dateStr)
    const today = new Date()
    const yesterday = new Date(today)
    yesterday.setDate(yesterday.getDate() - 1)

    if (d.toDateString() === today.toDateString()) return 'Today'
    if (d.toDateString() === yesterday.toDateString()) return 'Yesterday'
    return d.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' })
  }

  // Group messages by date for date dividers
  function groupByDate(msgs) {
    const result = []
    let currentDate = null

    groupMessages(msgs).forEach(group => {
      const msgDate = formatDate(group.messages[0].sent_at)
      if (msgDate !== currentDate) {
        result.push({ type: 'date', label: msgDate })
        currentDate = msgDate
      }
      result.push({ type: 'group', ...group })
    })

    return result
  }

  const items = groupByDate(messages)

  return (
    <>
      {/* Messages area */}
      <div className="chat-messages">

        {/* Empty state */}
        {messages.length === 0 && (
          <div style={{
            textAlign: 'center',
            padding: '40px 20px',
            color: 'var(--slate-mid)',
          }}>
            <div style={{ fontSize: 32, marginBottom: 12 }}>👋</div>
            <p style={{ fontSize: 14, lineHeight: 1.6 }}>
              You're connected with <strong>{otherUsername}</strong>.
              <br />Say hello and share what's on your mind.
            </p>
          </div>
        )}

        {/* Render messages */}
        {items.map((item, i) => {
          if (item.type === 'date') {
            return (
              <div className="date-divider" key={`date-${i}`}>
                <span>{item.label}</span>
              </div>
            )
          }

          return (
            <div
              key={`group-${i}`}
              className={`message-row ${item.isMe ? 'mine' : 'theirs'}`}
            >
              {item.messages.map((msg, j) => (
                <div
                  key={msg.id}
                  className={`bubble ${item.isMe ? 'mine' : 'theirs'}`}
                  style={{
                    marginTop: j > 0 ? 2 : 0,
                    borderRadius: item.isMe
                      ? `18px 18px ${j === item.messages.length - 1 ? '4px' : '18px'} 18px`
                      : `18px 18px 18px ${j === item.messages.length - 1 ? '4px' : '18px'}`,
                  }}
                >
                  {msg.content}
                </div>
              ))}
              {/* Timestamp on last message in group */}
              <div className="bubble-time">
                {formatTime(item.messages[item.messages.length - 1].sent_at)}
              </div>
            </div>
          )
        })}

        {/* Typing indicator placeholder */}
        {isTyping && (
          <div className="message-row theirs">
            <div className="typing-indicator">
              <div className="typing-dot" />
              <div className="typing-dot" />
              <div className="typing-dot" />
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Input area */}
      <div className="chat-input-area">
        <textarea
          ref={textareaRef}
          className="chat-textarea"
          value={text}
          onChange={handleInput}
          onKeyDown={handleKeyDown}
          placeholder="Message…"
          rows={1}
          disabled={sending}
        />
        <button
          className="send-btn"
          onClick={sendMessage}
          disabled={!text.trim() || sending}
          aria-label="Send message"
        >
          <SendIcon />
        </button>
      </div>
    </>
  )
}
