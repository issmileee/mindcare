import { useEffect, useState } from 'react'
import { X, User, Calendar, FileText, Activity, Clock, AlertCircle } from 'lucide-react'
import { useAppStore } from '../stores/appStore'

const TABS = [
  { key: 'overview', label: 'Overview', icon: User },
  { key: 'history', label: 'Medical History', icon: FileText },
  { key: 'appointments', label: 'Appointments', icon: Calendar },
]

function formatDate(value) {
  if (!value) return '-'
  return new Date(value).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
}

function formatDateTime(value) {
  if (!value) return '-'
  return new Date(value).toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function statusColor(status) {
  const map = {
    priority: '#ef4444',
    active: '#22c55e',
    follow_up: '#f59e0b',
    scheduled: '#3b82f6',
    in_progress: '#8b5cf6',
    completed: '#6b7280',
    urgent: '#ef4444',
    normal: '#22c55e',
  }
  return map[status] || 'var(--text-muted)'
}

export default function PatientDetailPanel({ patientId, onClose }) {
  const { getToken } = useAppStore()
  const [detail, setDetail] = useState(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('overview')
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!patientId) return
    setLoading(true)
    setError(null)
    setActiveTab('overview')

    const token = getToken()
    fetch(`/api/clinic/patients/${patientId}/detail`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((r) => {
        if (!r.ok) throw new Error('Failed to load patient details')
        return r.json()
      })
      .then((data) => setDetail(data))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [patientId])

  if (!patientId) return null

  return (
    <div className="patient-detail-panel">
      {/* Header */}
      <div className="pdp-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div className="pdp-avatar">
            <User size={20} />
          </div>
          <div>
            <div className="pdp-name">{loading ? 'Loading...' : detail?.full_name || '-'}</div>
            <div className="pdp-meta">
              {detail && (
                <>
                  {detail.age} th &bull; {detail.gender} &bull;{' '}
                  <span style={{ color: statusColor(detail.status), fontWeight: 700 }}>
                    {detail.status}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>
        <button className="icon-btn" onClick={onClose} aria-label="Close panel">
          <X size={16} />
        </button>
      </div>

      {/* Tabs */}
      <div className="pdp-tabs">
        {TABS.map((tab) => {
          const Icon = tab.icon
          return (
            <button
              key={tab.key}
              className={`pdp-tab-btn${activeTab === tab.key ? ' active' : ''}`}
              onClick={() => setActiveTab(tab.key)}
            >
              <Icon size={13} />
              {tab.label}
            </button>
          )
        })}
      </div>

      {/* Body */}
      <div className="pdp-body">
        {loading && (
          <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)' }}>
            <Activity size={24} style={{ margin: '0 auto 8px' }} />
            <div>Loading...</div>
          </div>
        )}

        {error && (
          <div style={{ padding: 16, color: '#ef4444', display: 'flex', gap: 8, alignItems: 'center' }}>
            <AlertCircle size={16} />
            {error}
          </div>
        )}

        {!loading && !error && detail && activeTab === 'overview' && (
          <div className="pdp-section">
            <div className="pdp-row">
              <span className="pdp-label">Primary Issue</span>
              <span className="pdp-value">{detail.primary_issue}</span>
            </div>
            <div className="pdp-row">
              <span className="pdp-label">Assigned Doctor</span>
              <span className="pdp-value">{detail.doctor_name || '-'}</span>
            </div>
            <div className="pdp-row">
              <span className="pdp-label">Last Visit</span>
              <span className="pdp-value">{formatDate(detail.last_visit)}</span>
            </div>
            <div className="pdp-row">
              <span className="pdp-label">Registered</span>
              <span className="pdp-value">{formatDate(detail.created_at)}</span>
            </div>
            <div className="pdp-divider" />
            <div className="pdp-stat-row">
              <div className="pdp-stat">
                <strong>{detail.appointments.length}</strong>
                <small>Appointments</small>
              </div>
              <div className="pdp-stat">
                <strong>{detail.medical_records.length}</strong>
                <small>Medical Records</small>
              </div>
              <div className="pdp-stat">
                <strong>
                  {detail.appointments.filter((a) => a.status === 'scheduled').length}
                </strong>
                <small>Upcoming</small>
              </div>
            </div>
          </div>
        )}

        {!loading && !error && detail && activeTab === 'history' && (
          <div className="pdp-list">
            {detail.medical_records.length === 0 ? (
              <div className="pdp-empty">
                <FileText size={24} />
                <div>No medical records yet</div>
                <small>Records are created after consultation is completed</small>
              </div>
            ) : (
              detail.medical_records.map((rec) => (
                <div key={rec.id} className="pdp-card">
                  <div className="pdp-card-header">
                    <span className="soft-chip">{rec.record_type}</span>
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      <Clock size={11} style={{ verticalAlign: 'middle' }} />{' '}
                      {formatDate(rec.updated_at)}
                    </span>
                  </div>
                  <div className="pdp-card-title">{rec.primary_diagnosis || 'No diagnosis'}</div>
                  {rec.secondary_diagnosis && (
                    <div style={{ fontSize: 12, color: 'var(--text-soft)', marginTop: 2 }}>
                      {rec.secondary_diagnosis}
                    </div>
                  )}
                  {rec.doctor_notes && (
                    <div className="pdp-notes">{rec.doctor_notes}</div>
                  )}
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6 }}>
                    Session: {rec.session_title}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {!loading && !error && detail && activeTab === 'appointments' && (
          <div className="pdp-list">
            {detail.appointments.length === 0 ? (
              <div className="pdp-empty">
                <Calendar size={24} />
                <div>No appointments yet</div>
              </div>
            ) : (
              detail.appointments.map((apt) => (
                <div key={apt.id} className="pdp-card">
                  <div className="pdp-card-header">
                    <span
                      className="soft-chip"
                      style={{ borderColor: statusColor(apt.status), color: statusColor(apt.status) }}
                    >
                      {apt.status}
                    </span>
                    <span
                      className="soft-chip"
                      style={{ borderColor: statusColor(apt.priority), color: statusColor(apt.priority) }}
                    >
                      {apt.priority}
                    </span>
                  </div>
                  <div className="pdp-card-title">{apt.reason}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-soft)', marginTop: 4 }}>
                    <Calendar size={11} style={{ verticalAlign: 'middle' }} />{' '}
                    {formatDateTime(apt.starts_at)}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-soft)', marginTop: 2 }}>
                    Dr. {apt.doctor_name}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  )
}
