import { Brain, ChevronDown, ChevronUp, LogOut, Plus, Sparkles, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { adminNavItems, doctorNavItems, footerNavItems } from '../../config/navigation'
import { useAppStore } from '../../stores/appStore'

function initials(label = '') {
  return (
    label
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join('') || 'MC'
  )
}

export default function Sidebar({ currentPage, setPage, collapsed = false, onLogout }) {
  const {
    currentUser,
    sessions,
    activeSessionId,
    selectSession,
    createSession,
    deleteSession,
  } = useAppStore()
  const [showSessions, setShowSessions] = useState(true)

  const navItems = useMemo(
    () => (currentUser?.role === 'clinic_admin' ? adminNavItems : doctorNavItems),
    [currentUser?.role]
  )

  const showSessionPanel = currentUser?.role === 'doctor'

  const handleNewSession = async () => {
    setPage('consultation')
    await createSession()
  }

  const handleSelectSession = async (id) => {
    setPage('consultation')
    await selectSession(id)
  }

  const handleDelete = async (event, id) => {
    event.stopPropagation()
    if (confirm('Delete this session?')) {
      await deleteSession(id)
    }
  }

  return (
    <aside className={`sidebar${collapsed ? ' sidebar--collapsed' : ''}`}>
      <div className="brand">
        <div className="brand__mark">
          <Brain size={22} />
        </div>
        <div className="sidebar__full-only">
          <div className="brand__title">mindcare</div>
          <div style={{ color: 'var(--text-soft)', fontSize: 12 }}>
            {currentUser?.role === 'clinic_admin' ? 'Clinic operations control' : 'Doctor consultation workspace'}
          </div>
        </div>
      </div>

      <div className="sidebar-card">
        <div
          style={{
            display: 'flex',
            justifyContent: collapsed ? 'center' : 'space-between',
            alignItems: 'center',
            marginBottom: 12,
          }}
        >
          <div className="sidebar__full-only">
            <div className="eyebrow">Workspace</div>
            <div style={{ fontWeight: 800, marginTop: 4 }}>
              {currentUser?.role === 'clinic_admin' ? 'Admin navigation' : 'Doctor navigation'}
            </div>
          </div>
          <span className={`soft-chip${collapsed ? ' sidebar__center-chip' : ''}`} style={{ padding: '7px 11px' }}>
            <Sparkles size={13} />
            <span className="sidebar__full-only">Mild UI</span>
          </span>
        </div>

        <div className="sidebar-nav">
          {navItems.map((item) => {
            const Icon = item.icon
            const active = currentPage === item.id
            return (
              <button
                key={item.id}
                className={active ? 'active' : ''}
                onClick={() => setPage(item.id)}
                title={collapsed ? item.label : undefined}
              >
                <Icon size={17} />
                <span className="sidebar__full-only" style={{ flex: 1 }}>
                  {item.label}
                </span>
                {item.badge && <span className="nav-live sidebar__full-only">{item.badge}</span>}
              </button>
            )
          })}
        </div>
      </div>

      {showSessionPanel && (
        <div className="sidebar-card" style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          <div
            style={{
              display: 'flex',
              justifyContent: collapsed ? 'center' : 'space-between',
              alignItems: 'center',
              marginBottom: 12,
              gap: 8,
            }}
          >
            <button
              onClick={() => setShowSessions((prev) => !prev)}
              className="ghost-btn"
              style={{ padding: 0, border: 'none' }}
              title={collapsed ? 'Consultation sessions' : undefined}
            >
              <span className="eyebrow sidebar__full-only">Consultation sessions</span>
              {showSessions ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>

            <button className="primary-btn" onClick={handleNewSession} style={{ padding: '10px 12px' }} title="New session">
              <Plus size={15} />
              <span className="sidebar__full-only">New</span>
            </button>
          </div>

          {showSessions && (
            <div className="session-list">
              {sessions.length === 0 && (
                <div style={{ color: 'var(--text-soft)', fontSize: 13, lineHeight: 1.6 }}>
                  No sessions yet. Create a new consultation room to start recording and saving patient context.
                </div>
              )}

              {sessions.map((session) => {
                const active = activeSessionId === session.id
                return (
                  <div
                    key={session.id}
                    className={`session-item${active ? ' active' : ''}`}
                    onClick={() => handleSelectSession(session.id)}
                    role="button"
                    tabIndex={0}
                  >
                    <div
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: 14,
                        background: active ? 'var(--primary)' : 'var(--bg-accent-soft)',
                        color: active ? '#fff' : 'var(--primary-deep)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                        fontWeight: 800,
                        fontSize: 12,
                      }}
                    >
                      {initials(session.patient_name || session.title)}
                    </div>

                    <div className="sidebar__full-only" style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: 13,
                          fontWeight: 800,
                          color: 'var(--text-main)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {session.title}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-soft)', marginTop: 3 }}>
                        {session.patient_name || 'Session without patient name'}
                      </div>
                    </div>

                    <button
                      aria-label="Delete session"
                      className="icon-btn sidebar__full-only"
                      onClick={(event) => handleDelete(event, session.id)}
                      style={{ width: 32, height: 32 }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      <div className="sidebar-card">
        <div className="sidebar-nav">
          {footerNavItems.map((item) => {
            const Icon = item.icon
            const active = currentPage === item.id
            return (
              <button
                key={item.id}
                className={active ? 'active' : ''}
                onClick={() => setPage(item.id)}
                title={collapsed ? item.label : undefined}
              >
                <Icon size={17} />
                <span className="sidebar__full-only">{item.label}</span>
              </button>
            )
          })}
          <button onClick={onLogout} title={collapsed ? 'Logout' : undefined}>
            <LogOut size={17} />
            <span className="sidebar__full-only">Logout</span>
          </button>
        </div>
      </div>
    </aside>
  )
}
