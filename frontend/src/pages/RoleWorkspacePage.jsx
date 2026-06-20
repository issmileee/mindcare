import { useMemo, useState } from 'react'
import { Activity, CalendarDays, Pencil, Plus, Search, Trash2, User, Clock, FileText } from 'lucide-react'
import { useAppStore } from '../stores/appStore'
import PatientDetailPanel from '../components/PatientDetailPanel'

// ============================================
// DOCTOR DASHBOARD
// ============================================
function DoctorDashboard() {
  const { stats, patients, appointments } = useAppStore()
  const todayAppointments = appointments.filter(apt => {
    const aptDate = new Date(apt.starts_at).toDateString()
    return aptDate === new Date().toDateString()
  })

  const upcomingAppointments = appointments.filter(apt => {
    const aptDate = new Date(apt.starts_at)
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    return aptDate > today
  }).slice(0, 5)

  return (
    <div className="page-shell">
      <div className="page-header">
        <div className="page-header__copy">
          <span className="eyebrow">Doctor Dashboard</span>
          <h1>Good morning, Doctor</h1>
          <p>Your today's schedule and patient overview</p>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="page-grid-admin">
        <div className="admin-card span-3">
          <div className="eyebrow">Today's Patients</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, margin: '10px 0' }}>
            {todayAppointments.length}
          </div>
          <div style={{ color: 'var(--text-soft)', fontSize: 13 }}>
            Scheduled appointments today
          </div>
        </div>

        <div className="admin-card span-3">
          <div className="eyebrow">Total Patients</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, margin: '10px 0' }}>
            {patients.length}
          </div>
          <div style={{ color: 'var(--text-soft)', fontSize: 13 }}>
            Registered in system
          </div>
        </div>

        <div className="admin-card span-3">
          <div className="eyebrow">Upcoming</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, margin: '10px 0' }}>
            {upcomingAppointments.length}
          </div>
          <div style={{ color: 'var(--text-soft)', fontSize: 13 }}>
            Next appointments
          </div>
        </div>
      </div>

      {/* Today's Schedule */}
      <div className="panel" style={{ marginTop: 24 }}>
        <div className="panel-header">
          <div>
            <div className="panel-title">Today's Schedule</div>
            <div className="panel-subtitle">Your appointments for today</div>
          </div>
          <span className="soft-chip">{todayAppointments.length} appointments</span>
        </div>

        {todayAppointments.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-soft)' }}>
            <CalendarDays size={40} style={{ margin: '0 auto 12px', opacity: 0.3 }} />
            <div>No appointments scheduled for today</div>
          </div>
        ) : (
          <div className="simple-list">
            {todayAppointments.map(apt => (
              <div key={apt.id} className="activity-row">
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700 }}>{apt.patient_name}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-soft)', marginTop: 4 }}>
                    {apt.reason}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>
                    {new Date(apt.starts_at).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                  </div>
                  <span className="soft-chip" style={{ marginTop: 4, display: 'inline-block' }}>
                    {apt.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// ============================================
// ADMIN DASHBOARD
// ============================================
function AdminDashboard() {
  const { stats, patients, appointments, doctors } = useAppStore()

  return (
    <div className="page-shell">
      <div className="page-header">
        <div className="page-header__copy">
          <span className="eyebrow">Admin Dashboard</span>
          <h1>Clinic Operations Overview</h1>
          <p>Key metrics and operational status</p>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="page-grid-admin">
        <div className="admin-card span-3">
          <div className="eyebrow">Total Patients</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, margin: '10px 0' }}>
            {stats?.database?.patients ?? patients.length}
          </div>
          <div style={{ color: 'var(--text-soft)', fontSize: 13 }}>
            Active patient records
          </div>
        </div>

        <div className="admin-card span-3">
          <div className="eyebrow">Active Doctors</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, margin: '10px 0' }}>
            {doctors.filter(d => d.status === 'active').length}
          </div>
          <div style={{ color: 'var(--text-soft)', fontSize: 13 }}>
            Currently practicing
          </div>
        </div>

        <div className="admin-card span-3">
          <div className="eyebrow">Appointments</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, margin: '10px 0' }}>
            {stats?.database?.appointments ?? appointments.length}
          </div>
          <div style={{ color: 'var(--text-soft)', fontSize: 13 }}>
            Total scheduled
          </div>
        </div>

        <div className="admin-card span-3">
          <div className="eyebrow">Sessions</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, margin: '10px 0' }}>
            {stats?.database?.sessions ?? 0}
          </div>
          <div style={{ color: 'var(--text-soft)', fontSize: 13 }}>
            Consultations stored
          </div>
        </div>
      </div>

      {/* System Status */}
      <div className="panel" style={{ marginTop: 24 }}>
        <div className="panel-header">
          <div>
            <div className="panel-title">System Status</div>
            <div className="panel-subtitle">Backend and AI service health</div>
          </div>
          <Activity size={18} color="var(--primary)" />
        </div>

        <div className="simple-list">
          <div className="note-card" style={{ padding: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
              <span style={{ fontWeight: 700 }}>Backend API</span>
              <span style={{ color: 'var(--success)', fontWeight: 600 }}>● Online</span>
            </div>
          </div>

          <div className="note-card" style={{ padding: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
              <span style={{ fontWeight: 700 }}>AI Model</span>
              <span style={{ color: stats?.config?.default_model ? 'var(--success)' : 'var(--warning)', fontWeight: 600 }}>
                ● {stats?.config?.default_model ? 'Ready' : 'Check'}
              </span>
            </div>
          </div>

          {stats?.system && (
            <div className="note-card" style={{ padding: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <span style={{ fontWeight: 700 }}>Server Load</span>
                <span>{stats.system.cpu_percent}% CPU</span>
              </div>
              <div className="progress">
                <span style={{ width: `${stats.system.cpu_percent}%` }} />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// ============================================
// GENERIC CRUD PAGE (Patients, Doctors, Appointments, Records)
// ============================================
function CrudPage({ title, subtitle, fields, data, onCreate, onUpdate, onDelete }) {
  const [search, setSearch] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState({})

  const filteredData = useMemo(() => {
    const term = search.toLowerCase()
    return data.filter(item =>
      Object.values(item).some(val =>
        String(val).toLowerCase().includes(term)
      )
    )
  }, [data, search])

  const resetForm = () => {
    setEditingId(null)
    setForm({})
  }

  const handleSubmit = async () => {
    if (editingId) {
      await onUpdate(editingId, form)
    } else {
      await onCreate(form)
    }
    resetForm()
  }

  const startEdit = (item) => {
    setEditingId(item.id)
    setForm(item)
  }

  return (
    <div className="page-shell">
      <div className="page-header">
        <div className="page-header__copy">
          <span className="eyebrow">{title}</span>
          <h1>{subtitle}</h1>
        </div>
        {!editingId && (
          <button className="primary-btn" onClick={() => setForm({})}>
            <Plus size={16} />
            Add New
          </button>
        )}
      </div>

      {/* Edit/Create Form */}
      {editingId !== null && (
        <div className="panel" style={{ marginBottom: 24 }}>
          <div className="panel-title" style={{ marginBottom: 16 }}>
            {editingId ? 'Edit' : 'Create New'}
          </div>
          <div className="simple-list">
            {fields.map(field => (
              <div key={field.name} className="field">
                <label>{field.label}</label>
                {field.type === 'select' ? (
                  <select
                    value={form[field.name] ?? ''}
                    onChange={e => setForm({ ...form, [field.name]: e.target.value })}
                  >
                    <option value="">Select...</option>
                    {field.options.map(opt => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    type={field.type || 'text'}
                    value={form[field.name] ?? ''}
                    onChange={e => setForm({ ...form, [field.name]: e.target.value })}
                    placeholder={field.placeholder}
                  />
                )}
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
            <button className="primary-btn" onClick={handleSubmit} style={{ flex: 1 }}>
              {editingId ? 'Update' : 'Create'}
            </button>
            <button className="secondary-btn" onClick={resetForm}>Cancel</button>
          </div>
        </div>
      )}

      {/* Search & List */}
      <div className="panel">
        <div className="field" style={{ marginBottom: 16 }}>
          <Search size={16} style={{ position: 'absolute', left: 14, top: 14, color: 'var(--text-muted)' }} />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search..."
            style={{ paddingLeft: 40 }}
          />
        </div>

        {filteredData.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-soft)' }}>
            <div>No data found</div>
          </div>
        ) : (
          <div className="simple-list">
            {filteredData.map(item => (
              <div key={item.id} className="activity-row">
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700 }}>{item.full_name || item.patient_name || item.name || '-'}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-soft)', marginTop: 4 }}>
                    {item.specialty || item.primary_issue || item.reason || ''}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button className="icon-btn" onClick={() => startEdit(item)}>
                    <Pencil size={14} />
                  </button>
                  <button className="icon-btn" onClick={() => onDelete(item.id)}>
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// ============================================
// MAIN COMPONENT
// ============================================
export default function RoleWorkspacePage({ pageKey }) {
  const state = useAppStore()
  const {
    currentUser,
    patients,
    appointments,
    doctors,
    medicalRecords,
    createPatient,
    updatePatient,
    deletePatient,
    createAppointment,
    updateAppointment,
    deleteAppointment,
    createDoctor,
    updateDoctor,
    deleteDoctor,
  } = state

  // Doctor Dashboard
  if (pageKey === 'doctor-dashboard') {
    return <DoctorDashboard />
  }

  // Admin Dashboard
  if (pageKey === 'admin-dashboard') {
    return <AdminDashboard />
  }

  // Doctor Pages
  if (pageKey === 'doctor-patients') {
    return (
      <CrudPage
        title="Patients"
        subtitle="Patient Directory"
        fields={[
          { name: 'full_name', label: 'Full Name', placeholder: 'Patient name' },
          { name: 'age', label: 'Age', type: 'number', placeholder: 'Age' },
          { name: 'gender', label: 'Gender', placeholder: 'Male / Female' },
          { name: 'primary_issue', label: 'Primary Issue', placeholder: 'Main complaint' },
          { name: 'last_visit', label: 'Last Visit', type: 'date' },
        ]}
        data={patients}
        onCreate={createPatient}
        onUpdate={updatePatient}
        onDelete={deletePatient}
      />
    )
  }

  if (pageKey === 'doctor-appointments') {
    return (
      <CrudPage
        title="Appointments"
        subtitle="Your Schedule"
        fields={[
          {
            name: 'patient_id',
            label: 'Patient',
            type: 'select',
            options: patients.map(p => ({ value: p.id, label: p.full_name })),
          },
          { name: 'starts_at', label: 'Starts At', type: 'datetime-local' },
          { name: 'reason', label: 'Reason', placeholder: 'Reason for appointment' },
          {
            name: 'status',
            label: 'Status',
            type: 'select',
            options: [
              { value: 'scheduled', label: 'Scheduled' },
              { value: 'in_progress', label: 'In Progress' },
              { value: 'completed', label: 'Completed' },
            ],
          },
        ]}
        data={appointments}
        onCreate={createAppointment}
        onUpdate={updateAppointment}
        onDelete={deleteAppointment}
      />
    )
  }

  if (pageKey === 'doctor-records') {
    return (
      <div className="page-shell">
        <div className="page-header">
          <div className="page-header__copy">
            <span className="eyebrow">Medical Records</span>
            <h1>Patient Medical History</h1>
          </div>
        </div>

        <div className="panel">
          {medicalRecords.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 60, color: 'var(--text-soft)' }}>
              <FileText size={48} style={{ margin: '0 auto 16px', opacity: 0.3 }} />
              <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 8 }}>No medical records yet</div>
              <div style={{ fontSize: 13 }}>Records are created when consultations are completed</div>
            </div>
          ) : (
            <div className="simple-list">
              {medicalRecords.map(record => (
                <div key={record.id} className="activity-row">
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 700 }}>{record.patient_name}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-soft)', marginTop: 4 }}>
                      {record.primary_diagnosis || 'No diagnosis'}
                    </div>
                    {record.doctor_notes && (
                      <div style={{ fontSize: 12, color: 'var(--text-soft)', marginTop: 4 }}>
                        {record.doctor_notes}
                      </div>
                    )}
                  </div>
                  <div style={{ textAlign: 'right', fontSize: 12, color: 'var(--text-muted)' }}>
                    <Clock size={12} style={{ verticalAlign: 'middle' }} />
                    {' '}{new Date(record.updated_at).toLocaleDateString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    )
  }

  // Admin Pages
  if (pageKey === 'admin-doctors') {
    return (
      <CrudPage
        title="Doctors"
        subtitle="Medical Staff Management"
        fields={[
          { name: 'full_name', label: 'Full Name', placeholder: 'Doctor name' },
          { name: 'specialty', label: 'Specialty', placeholder: 'Specialization' },
          {
            name: 'status',
            label: 'Status',
            type: 'select',
            options: [
              { value: 'active', label: 'Active' },
              { value: 'on_leave', label: 'On Leave' },
            ],
          },
        ]}
        data={doctors}
        onCreate={createDoctor}
        onUpdate={updateDoctor}
        onDelete={deleteDoctor}
      />
    )
  }

  if (pageKey === 'admin-patients') {
    return (
      <CrudPage
        title="Patients"
        subtitle="Patient Registry"
        fields={[
          { name: 'full_name', label: 'Full Name', placeholder: 'Patient name' },
          { name: 'age', label: 'Age', type: 'number', placeholder: 'Age' },
          { name: 'gender', label: 'Gender', placeholder: 'Male / Female' },
          { name: 'primary_issue', label: 'Primary Issue', placeholder: 'Main complaint' },
        ]}
        data={patients}
        onCreate={createPatient}
        onUpdate={updatePatient}
        onDelete={deletePatient}
      />
    )
  }

  if (pageKey === 'admin-schedule') {
    return (
      <CrudPage
        title="Schedule"
        subtitle="Appointment Coordination"
        fields={[
          {
            name: 'patient_id',
            label: 'Patient',
            type: 'select',
            options: patients.map(p => ({ value: p.id, label: p.full_name })),
          },
          {
            name: 'doctor_id',
            label: 'Doctor',
            type: 'select',
            options: doctors.map(d => ({ value: d.id, label: d.full_name })),
          },
          { name: 'starts_at', label: 'Starts At', type: 'datetime-local' },
          { name: 'reason', label: 'Reason', placeholder: 'Reason for appointment' },
        ]}
        data={appointments}
        onCreate={createAppointment}
        onUpdate={updateAppointment}
        onDelete={deleteAppointment}
      />
    )
  }

  // Default fallback
  return (
    <div className="page-shell">
      <div className="panel" style={{ textAlign: 'center', padding: 80 }}>
        <div style={{ fontSize: 48, marginBottom: 16 }}>🚧</div>
        <h2 style={{ marginBottom: 8 }}>Page Under Development</h2>
        <p style={{ color: 'var(--text-soft)' }}>
          This feature is being built. Check back soon!
        </p>
      </div>
    </div>
  )
}
