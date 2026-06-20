import { useState } from 'react'
import { Brain, Loader, LockKeyhole } from 'lucide-react'
import { useAppStore } from '../stores/appStore'

export default function LoginPage() {
  const { login } = useAppStore()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()
    setLoading(true)
    try {
      await login(username, password)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-shell">
      {/* Centered Logo & Brand */}
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        marginBottom: 40,
        textAlign: 'center'
      }}>
        <div style={{
          width: 80,
          height: 80,
          borderRadius: 20,
          background: 'linear-gradient(135deg, var(--sage), var(--sage-dark))',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'white',
          marginBottom: 16,
          boxShadow: '0 8px 32px rgba(78, 116, 94, 0.25)'
        }}>
          <Brain size={40} />
        </div>
        <h1 style={{
          fontFamily: 'DM Serif Display',
          fontSize: 36,
          color: 'var(--ink)',
          marginBottom: 8,
          letterSpacing: '-0.5px'
        }}>
          MindCare
        </h1>
        <p style={{
          color: 'var(--ink-soft)',
          fontSize: 15,
          maxWidth: 400,
          lineHeight: 1.6
        }}>
          AI-powered mental health clinic management system
        </p>
      </div>

      {/* Login Form */}
      <div className="login-card">
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="field">
            <label>Username</label>
            <input
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              placeholder="Enter your username"
            />
          </div>

          <div className="field">
            <label>Password</label>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter your password"
            />
          </div>

          <button
            className="primary-btn"
            type="submit"
            disabled={loading}
            style={{
              width: '100%',
              marginTop: 6,
              padding: '14px 20px',
              fontSize: 15,
              fontWeight: 600
            }}
          >
            {loading ? (
              <Loader size={18} style={{ animation: 'spin 1s linear infinite' }} />
            ) : (
              <LockKeyhole size={18} />
            )}
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  )
}
