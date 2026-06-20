import { useEffect, useMemo, useState } from 'react'
import { Bell, CalendarDays, LogOut, PanelLeftClose, PanelLeftOpen, Search, Sparkles } from 'lucide-react'
import { Toaster } from 'react-hot-toast'
import Sidebar from './components/layout/Sidebar'
import { adminNavItems, doctorNavItems, pageMeta } from './config/navigation'
import ChatPage from './pages/ChatPage'
import LoginPage from './pages/LoginPage'
import RoleWorkspacePage from './pages/RoleWorkspacePage'
import { useAppStore } from './stores/appStore'

const roleLabel = {
  doctor: 'Doctor',
  clinic_admin: 'Clinic Admin',
}

export default function App() {
  const [page, setPage] = useState(() => window.location.hash.slice(1) || 'consultation')
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    const stored = window.localStorage.getItem('mindcare-sidebar-collapsed')
    return stored === '1'
  })
  const {
    authReady,
    currentUser,
    restoreAuth,
    logout,
    fetchAppointments,
    fetchDoctors,
    fetchMedicalRecords,
    fetchPatients,
    fetchSessions,
    fetchDocuments,
    fetchStats,
  } = useAppStore()

  const availablePages = useMemo(() => {
    if (currentUser?.role === 'clinic_admin') {
      return new Set([...adminNavItems.map((item) => item.id), 'settings'])
    }
    return new Set([...doctorNavItems.map((item) => item.id), 'settings'])
  }, [currentUser?.role])

  useEffect(() => {
    restoreAuth()
  }, [restoreAuth])

  useEffect(() => {
    if (!authReady || !currentUser) return

    fetchSessions()
    fetchDocuments()
    fetchStats()
    fetchPatients()
    fetchAppointments()
    fetchDoctors()
    fetchMedicalRecords()
  }, [authReady, currentUser, fetchAppointments, fetchDoctors, fetchDocuments, fetchMedicalRecords, fetchPatients, fetchSessions, fetchStats])

  useEffect(() => {
    const handler = () => setPage(window.location.hash.slice(1) || 'consultation')
    window.addEventListener('hashchange', handler)
    return () => window.removeEventListener('hashchange', handler)
  }, [])

  useEffect(() => {
    window.localStorage.setItem('mindcare-sidebar-collapsed', sidebarCollapsed ? '1' : '0')
  }, [sidebarCollapsed])

  useEffect(() => {
    if (!currentUser) return
    if (!availablePages.has(page)) {
      const fallback = currentUser.role === 'clinic_admin' ? 'admin-dashboard' : 'doctor-dashboard'
      window.location.hash = fallback
      setPage(fallback)
    }
  }, [availablePages, currentUser, page])

  const navigate = (nextPage) => {
    if (!availablePages.has(nextPage)) return
    window.location.hash = nextPage
    setPage(nextPage)
  }

  const meta = pageMeta[page] || pageMeta.consultation

  if (!authReady) {
    return <div className="login-loading">Preparing MindCare workspace...</div>
  }

  if (!currentUser) {
    return (
      <>
        <LoginPage />
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              fontFamily: 'Manrope, sans-serif',
              fontSize: 13,
              borderRadius: 14,
              background: '#ffffff',
              color: '#244034',
              border: '1px solid rgba(78, 116, 94, 0.14)',
            },
          }}
        />
      </>
    )
  }

  return (
    <div className="app-shell">
      <div className={`shell-frame${sidebarCollapsed ? ' shell-frame--collapsed' : ''}`}>
        <Sidebar currentPage={page} setPage={navigate} collapsed={sidebarCollapsed} onLogout={logout} />

        <header className="topbar">
          <button
            className="icon-btn"
            aria-label={sidebarCollapsed ? 'Open sidebar' : 'Close sidebar'}
            onClick={() => setSidebarCollapsed((previous) => !previous)}
          >
            {sidebarCollapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
          </button>

          <div className="topbar__title">
            <span className="eyebrow">{meta.label}</span>
            <strong className="display-title">{meta.title}</strong>
          </div>

          <div className="topbar__search">
            <input placeholder="Search patients, appointments, or records..." aria-label="Search content" />
            <span className="topbar__search-kbd">
              <Search size={13} style={{ verticalAlign: 'text-bottom', marginRight: 4 }} />
              Ctrl K
            </span>
          </div>

          <div className="topbar__actions">
            <span className="soft-chip">
              <Sparkles size={14} />
              {roleLabel[currentUser.role] || currentUser.role}
            </span>
            <span className="soft-chip">{currentUser.full_name}</span>
            <button className="icon-btn" aria-label="Calendar">
              <CalendarDays size={18} />
            </button>
            <button className="icon-btn" aria-label="Notifications">
              <Bell size={18} />
            </button>
            <button className="icon-btn" aria-label="Logout" onClick={logout}>
              <LogOut size={18} />
            </button>
          </div>
        </header>

        <main className="main-area">
          {page === 'consultation' && <ChatPage />}
          {page !== 'consultation' && <RoleWorkspacePage pageKey={page} />}
        </main>
      </div>

      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            fontFamily: 'Manrope, sans-serif',
            fontSize: 13,
            borderRadius: 14,
            background: '#ffffff',
            color: '#244034',
            border: '1px solid rgba(78, 116, 94, 0.14)',
          },
        }}
      />
    </div>
  )
}
