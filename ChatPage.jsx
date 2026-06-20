import { useState, useRef, useEffect } from 'react'
import { Send, Mic, MicOff, Square, FileText, ChevronDown, ChevronUp, Bot, User, Loader } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { useAppStore } from '../stores/appStore'
import AudioRecorder from '../components/chat/AudioRecorder'
import toast from 'react-hot-toast'

export default function ChatPage() {
  const { activeSessionId, messages, isStreaming, sendMessage, sessions, createSession } = useAppStore()
  const [input, setInput] = useState('')
  const [showAudio, setShowAudio] = useState(false)
  const [expandedSources, setExpandedSources] = useState({})
  const messagesEndRef = useRef(null)
  const textareaRef = useRef(null)

  const activeSession = sessions.find(s => s.id === activeSessionId)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const handleSend = async () => {
    if (!input.trim() || isStreaming) return
    if (!activeSessionId) {
      await createSession()
    }
    const msg = input
    setInput('')
    await sendMessage(msg)
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const toggleSources = (msgId) => {
    setExpandedSources(prev => ({ ...prev, [msgId]: !prev[msgId] }))
  }

  const handleTranscribed = (text) => {
    setInput(prev => prev ? prev + ' ' + text : text)
    setShowAudio(false)
    toast.success('Text successfully transcribed')
  }

  if (!activeSessionId) {
    return (
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 40 }}>
        <div style={{ textAlign: 'center', maxWidth: 420 }}>
          <div style={{ fontSize: 56, marginBottom: 16 }}>🧠</div>
          <h1 style={{ fontFamily: 'DM Serif Display', fontSize: 28, color: 'var(--ink)', marginBottom: 12 }}>
            Welcome to MindCare AI
          </h1>
          <p style={{ color: 'var(--ink-soft)', lineHeight: 1.7, marginBottom: 28 }}>
            AI assistant to support evidence-based mental health practices. Start a new session to begin your consultation.
          </p>
          <button
            onClick={() => useAppStore.getState().createSession()}
            style={{
              background: 'linear-gradient(135deg, var(--sage), var(--sage-dark))',
              color: 'white', padding: '12px 28px', borderRadius: 12,
              fontSize: 15, fontWeight: 500, boxShadow: 'var(--shadow-md)',
              transition: 'transform 0.15s'
            }}>
            Start New Session
          </button>
        </div>
      </div>
    )
  }

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden' }}>
      {/* Header */}
      <div style={{ padding: '14px 24px', borderBottom: '1px solid var(--border)', background: 'var(--warm-white)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
        <div>
          <h2 style={{ fontFamily: 'DM Serif Display', fontSize: 18, color: 'var(--ink)' }}>
            {activeSession?.title || 'Consultation Session'}
          </h2>
          {activeSession?.patient_name && (
            <p style={{ fontSize: 12, color: 'var(--ink-soft)' }}>Patient: {activeSession.patient_name}</p>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 11, padding: '4px 10px', borderRadius: 99, background: 'var(--sage-pale)', color: 'var(--sage-dark)', fontWeight: 500 }}>
            {activeSession?.model}
          </span>
        </div>
      </div>

      {/* Messages */}
      <div style={{ flex: 1, overflow: 'auto', padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 16 }}>
        {messages.length === 0 && (
          <div style={{ textAlign: 'center', color: 'var(--ink-soft)', marginTop: 60 }}>
            <Bot size={40} style={{ marginBottom: 12, color: 'var(--sage-light)' }} />
            <p style={{ fontSize: 14 }}>Start a conversation by typing your question below.</p>
          </div>
        )}

        {messages.map((msg, i) => (
          <div key={msg.id} className="animate-fade" style={{ display: 'flex', gap: 12, alignItems: 'flex-start', flexDirection: msg.role === 'user' ? 'row-reverse' : 'row' }}>
            {/* Avatar */}
            <div style={{
              width: 34, height: 34, borderRadius: 10, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: msg.role === 'user' ? 'var(--ink)' : 'linear-gradient(135deg, var(--sage), var(--sage-dark))',
              boxShadow: 'var(--shadow-sm)'
            }}>
              {msg.role === 'user' ? <User size={16} color="white" /> : <Bot size={16} color="white" />}
            </div>

            {/* Bubble */}
            <div style={{ maxWidth: '72%' }}>
              <div style={{
                padding: '12px 16px', borderRadius: msg.role === 'user' ? '18px 4px 18px 18px' : '4px 18px 18px 18px',
                background: msg.role === 'user' ? 'var(--ink)' : 'var(--warm-white)',
                color: msg.role === 'user' ? 'white' : 'var(--ink)',
                boxShadow: 'var(--shadow-sm)',
                border: msg.role === 'assistant' ? '1px solid var(--border)' : 'none',
                fontSize: 14, lineHeight: 1.6
              }}>
                {msg.role === 'assistant' && msg.content === '' && isStreaming ? (
                  <div style={{ display: 'flex', gap: 4, alignItems: 'center', padding: '4px 0' }}>
                    {[0, 1, 2].map(i => (
                      <div key={i} style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--sage)', animation: `pulse 1.2s ease-in-out ${i * 0.2}s infinite` }} />
                    ))}
                  </div>
                ) : msg.role === 'assistant' ? (
                  <div className="prose"><ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown></div>
                ) : (
                  <span style={{ whiteSpace: 'pre-wrap' }}>{msg.content}</span>
                )}
              </div>

              {/* Sources */}
              {msg.role === 'assistant' && msg.sources && msg.sources.length > 0 && (
                <div style={{ marginTop: 6 }}>
                  <button
                    onClick={() => toggleSources(msg.id)}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, color: 'var(--sage-dark)',
                      background: 'transparent', padding: '3px 0', fontWeight: 500
                    }}>
                    <FileText size={11} />
                    {msg.sources.length} document sources
                    {expandedSources[msg.id] ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
                  </button>

                  {expandedSources[msg.id] && (
                    <div style={{ marginTop: 6, display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {msg.sources.map((src, i) => (
                        <div key={i} style={{ padding: '8px 12px', borderRadius: 8, background: 'var(--sage-pale)', border: '1px solid var(--border)' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                            <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--sage-dark)' }}>{src.filename}</span>
                            <span style={{ fontSize: 10, color: 'var(--ink-soft)' }}>relevansi: {(src.relevance_score * 100).toFixed(0)}%</span>
                          </div>
                          <p style={{ fontSize: 11, color: 'var(--ink-soft)', lineHeight: 1.5, margin: 0 }}>{src.content.slice(0, 200)}...</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Audio recorder */}
      {showAudio && (
        <div style={{ padding: '12px 24px', borderTop: '1px solid var(--border)', background: 'var(--warm-white)' }}>
          <AudioRecorder onTranscribed={handleTranscribed} onClose={() => setShowAudio(false)} />
        </div>
      )}

      {/* Input area */}
      <div style={{ padding: '16px 24px', borderTop: '1px solid var(--border)', background: 'var(--warm-white)', flexShrink: 0 }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end' }}>
          <button
            onClick={() => setShowAudio(!showAudio)}
            title="Record consultation audio"
            style={{
              width: 42, height: 42, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: showAudio ? 'var(--danger-light)' : 'var(--sage-pale)',
              color: showAudio ? 'var(--danger)' : 'var(--sage-dark)',
              border: `1px solid ${showAudio ? 'var(--danger)' : 'var(--border)'}`,
              flexShrink: 0, transition: 'all 0.2s'
            }}>
            {showAudio ? <MicOff size={17} /> : <Mic size={17} />}
          </button>

          <div style={{ flex: 1, position: 'relative' }}>
            <textarea
              ref={textareaRef}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Type your question... (Enter to send, Shift+Enter for new line)"
              rows={1}
              style={{
                width: '100%', padding: '11px 16px', borderRadius: 12, resize: 'none',
                border: '1px solid var(--border)', background: 'var(--cream)',
                color: 'var(--ink)', fontSize: 14, lineHeight: 1.5, outline: 'none',
                maxHeight: 120, overflow: 'auto', fontFamily: 'DM Sans, sans-serif',
                boxShadow: 'var(--shadow-sm)'
              }}
              onInput={e => {
                e.target.style.height = 'auto'
                e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px'
              }}
            />
          </div>

          <button onClick={handleSend} disabled={!input.trim() || isStreaming}
            style={{
              width: 42, height: 42, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: input.trim() && !isStreaming ? 'linear-gradient(135deg, var(--sage), var(--sage-dark))' : 'var(--border)',
              color: 'white', flexShrink: 0, transition: 'all 0.2s',
              boxShadow: input.trim() && !isStreaming ? 'var(--shadow-sm)' : 'none'
            }}>
            {isStreaming ? <Loader size={17} style={{ animation: 'spin 1s linear infinite' }} /> : <Send size={17} />}
          </button>
        </div>
      </div>
    </div>
  )
}
