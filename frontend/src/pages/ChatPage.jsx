import { useEffect, useRef, useState } from 'react'
import {
  Bot,
  FileText,
  Loader,
  Mic,
  MicOff,
  Plus,
  Send,
  User,
} from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import toast from 'react-hot-toast'
import { useAppStore } from '../stores/appStore'
import AudioRecorder from '../components/chat/AudioRecorder'

function formatTime(value) {
  return new Date(value).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
}

export default function ChatPage() {
  const {
    activeSessionId,
    messages,
    isStreaming,
    sendMessage,
    sessions,
    createSession,
  } = useAppStore()
  const [input, setInput] = useState('')
  const [showAudio, setShowAudio] = useState(false)
  const [expandedSources, setExpandedSources] = useState({})
  const textareaRef = useRef(null)
  const messagesEndRef = useRef(null)

  const activeSession = sessions.find(item => item.id === activeSessionId)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const ensureSession = async () => {
    if (activeSessionId) return activeSessionId
    const session = await createSession()
    return session?.id || null
  }

  const handleSend = async () => {
    if (!input.trim() || isStreaming) return
    const sessionId = await ensureSession()
    if (!sessionId) return
    const message = input
    setInput('')
    await sendMessage(message)
  }

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      handleSend()
    }
  }

  const handleTranscribed = (text) => {
    setInput(previous => (previous ? `${previous} ${text}` : text))
    setShowAudio(false)
    toast.success('Transcription added to chat')
  }

  const toggleSources = (messageId) => {
    setExpandedSources(previous => ({ ...previous, [messageId]: !previous[messageId] }))
  }

  // Welcome screen when no active session
  if (!activeSessionId) {
    return (
      <div style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 40,
        textAlign: 'center'
      }}>
        <div style={{ maxWidth: 480 }}>
          <div style={{
            width: 80,
            height: 80,
            borderRadius: 20,
            background: 'linear-gradient(135deg, var(--sage), var(--sage-dark))',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'white',
            margin: '0 auto 24px',
            boxShadow: '0 8px 32px rgba(78, 116, 94, 0.25)'
          }}>
            <Bot size={40} />
          </div>
          <h1 style={{
            fontFamily: 'DM Serif Display',
            fontSize: 28,
            color: 'var(--ink)',
            marginBottom: 12
          }}>
            Start a Consultation
          </h1>
          <p style={{
            color: 'var(--ink-soft)',
            lineHeight: 1.7,
            marginBottom: 28,
            fontSize: 15
          }}>
            AI assistant for evidence-based mental health consultation. Ask questions, get insights, and build patient understanding.
          </p>
          <button
            onClick={() => createSession()}
            style={{
              background: 'linear-gradient(135deg, var(--sage), var(--sage-dark))',
              color: 'white',
              padding: '14px 32px',
              borderRadius: 12,
              fontSize: 15,
              fontWeight: 600,
              boxShadow: 'var(--shadow-md)',
              border: 'none',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8
            }}
          >
            <Plus size={18} />
            New Session
          </button>
        </div>
      </div>
    )
  }

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden' }}>
      {/* Header */}
      <div style={{
        padding: '16px 24px',
        borderBottom: '1px solid var(--border)',
        background: 'var(--warm-white)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexShrink: 0
      }}>
        <div>
          <h2 style={{ fontFamily: 'DM Serif Display', fontSize: 18, color: 'var(--ink)' }}>
            {activeSession?.title || 'Consultation Session'}
          </h2>
          <p style={{ fontSize: 12, color: 'var(--ink-soft)', marginTop: 2 }}>
            {activeSession?.model || 'AI Model'}
          </p>
        </div>
        <span style={{
          fontSize: 11,
          padding: '4px 10px',
          borderRadius: 99,
          background: 'var(--sage-pale)',
          color: 'var(--sage-dark)',
          fontWeight: 600
        }}>
          {isStreaming ? 'Thinking...' : 'Ready'}
        </span>
      </div>

      {/* Messages */}
      <div style={{
        flex: 1,
        overflow: 'auto',
        padding: '24px',
        display: 'flex',
        flexDirection: 'column',
        gap: 20
      }}>
        {messages.length === 0 && (
          <div style={{ textAlign: 'center', color: 'var(--ink-soft)', marginTop: 60 }}>
            <Bot size={40} style={{ marginBottom: 12, color: 'var(--sage-light)', opacity: 0.5 }} />
            <p style={{ fontSize: 14 }}>Start the conversation by typing below or recording audio.</p>
          </div>
        )}

        {messages.map(msg => (
          <div key={msg.id} style={{
            display: 'flex',
            gap: 12,
            alignItems: 'flex-start',
            flexDirection: msg.role === 'user' ? 'row-reverse' : 'row'
          }}>
            {/* Avatar */}
            <div style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              flexShrink: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: msg.role === 'user'
                ? 'var(--ink)'
                : 'linear-gradient(135deg, var(--sage), var(--sage-dark))',
              boxShadow: 'var(--shadow-sm)'
            }}>
              {msg.role === 'user'
                ? <User size={16} color="white" />
                : <Bot size={16} color="white" />}
            </div>

            {/* Bubble */}
            <div style={{ maxWidth: '75%' }}>
              <div style={{
                padding: '14px 18px',
                borderRadius: msg.role === 'user' ? '18px 4px 18px 18px' : '4px 18px 18px 18px',
                background: msg.role === 'user' ? 'var(--ink)' : 'white',
                color: msg.role === 'user' ? 'white' : 'var(--ink)',
                boxShadow: 'var(--shadow-sm)',
                border: msg.role === 'assistant' ? '1px solid var(--border)' : 'none',
                fontSize: 14,
                lineHeight: 1.6
              }}>
                {msg.role === 'assistant' && msg.content === '' && isStreaming ? (
                  <div style={{ display: 'flex', gap: 4, alignItems: 'center', padding: '4px 0' }}>
                    {[0, 1, 2].map(i => (
                      <div key={i} style={{
                        width: 6,
                        height: 6,
                        borderRadius: '50%',
                        background: 'var(--sage)',
                        animation: `pulse 1.2s ease-in-out ${i * 0.2}s infinite`
                      }} />
                    ))}
                  </div>
                ) : msg.role === 'assistant' ? (
                  <div className="prose">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown>
                  </div>
                ) : (
                  <span style={{ whiteSpace: 'pre-wrap' }}>{msg.content}</span>
                )}
              </div>

              {/* Timestamp */}
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4, textAlign: msg.role === 'user' ? 'right' : 'left' }}>
                {formatTime(msg.created_at)}
              </div>

              {/* Sources */}
              {msg.role === 'assistant' && msg.sources && msg.sources.length > 0 && (
                <div style={{ marginTop: 8 }}>
                  <button
                    onClick={() => toggleSources(msg.id)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 4,
                      fontSize: 11,
                      color: 'var(--sage-dark)',
                      background: 'transparent',
                      padding: '4px 0',
                      fontWeight: 600,
                      border: 'none',
                      cursor: 'pointer'
                    }}
                  >
                    <FileText size={11} />
                    {msg.sources.length} document sources
                  </button>

                  {expandedSources[msg.id] && (
                    <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {msg.sources.map((src, i) => (
                        <div key={i} style={{
                          padding: '10px 14px',
                          borderRadius: 8,
                          background: 'var(--sage-pale)',
                          border: '1px solid var(--border)'
                        }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                            <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--sage-dark)' }}>
                              {src.filename}
                            </span>
                            <span style={{ fontSize: 10, color: 'var(--ink-soft)' }}>
                              {(src.relevance_score * 100).toFixed(0)}% match
                            </span>
                          </div>
                          <p style={{ fontSize: 11, color: 'var(--ink-soft)', lineHeight: 1.5, margin: 0 }}>
                            {src.content.slice(0, 200)}...
                          </p>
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
        <div style={{
          padding: '16px 24px',
          borderTop: '1px solid var(--border)',
          background: 'var(--warm-white)'
        }}>
          <AudioRecorder onTranscribed={handleTranscribed} onClose={() => setShowAudio(false)} />
        </div>
      )}

      {/* Input area */}
      <div style={{
        padding: '16px 24px',
        borderTop: '1px solid var(--border)',
        background: 'var(--warm-white)',
        flexShrink: 0
      }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end' }}>
          <button
            onClick={() => setShowAudio(!showAudio)}
            title="Record audio"
            style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: showAudio ? 'var(--danger-light)' : 'var(--sage-pale)',
              color: showAudio ? 'var(--danger)' : 'var(--sage-dark)',
              border: `1px solid ${showAudio ? 'var(--danger)' : 'var(--border)'}`,
              flexShrink: 0,
              transition: 'all 0.2s',
              cursor: 'pointer'
            }}
          >
            {showAudio ? <MicOff size={18} /> : <Mic size={18} />}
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
                width: '100%',
                padding: '12px 18px',
                borderRadius: 12,
                resize: 'none',
                border: '1px solid var(--border)',
                background: 'white',
                color: 'var(--ink)',
                fontSize: 14,
                lineHeight: 1.5,
                outline: 'none',
                maxHeight: 120,
                overflow: 'auto',
                fontFamily: 'inherit',
                boxShadow: 'var(--shadow-sm)'
              }}
              onInput={e => {
                e.target.style.height = 'auto'
                e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px'
              }}
            />
          </div>

          <button
            onClick={handleSend}
            disabled={!input.trim() || isStreaming}
            style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: input.trim() && !isStreaming
                ? 'linear-gradient(135deg, var(--sage), var(--sage-dark))'
                : 'var(--border)',
              color: 'white',
              flexShrink: 0,
              transition: 'all 0.2s',
              boxShadow: input.trim() && !isStreaming ? 'var(--shadow-sm)' : 'none',
              cursor: input.trim() && !isStreaming ? 'pointer' : 'not-allowed'
            }}
          >
            {isStreaming
              ? <Loader size={18} style={{ animation: 'spin 1s linear infinite' }} />
              : <Send size={18} />}
          </button>
        </div>
      </div>
    </div>
  )
}
