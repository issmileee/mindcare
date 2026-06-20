import { create } from 'zustand'
import toast from 'react-hot-toast'

// Relative `/api` → via Vite proxy. Set VITE_API_URL=http://127.0.0.1:PORT/api for direct calls to uvicorn (without proxy).
const API = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')
const AUTH_STORAGE_KEY = 'mindcare-user'

/** Read JSON body; if empty or not JSON, return null or a safe { detail } for display. */
async function readResponseJson(response) {
  const text = await response.text()
  if (!text.trim()) return null
  try {
    return JSON.parse(text)
  } catch {
    return { detail: text.slice(0, 300) }
  }
}

// Helper: fetch dengan Authorization header otomatis
function authFetch(url, options = {}, token) {
  const headers = { ...(options.headers || {}) }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`
  }
  // Jangan set Content-Type untuk FormData (biarkan browser set boundary)
  if (options.body && !(options.body instanceof FormData)) {
    headers['Content-Type'] = headers['Content-Type'] || 'application/json'
  }
  return fetch(url, { ...options, headers })
}

export const useAppStore = create((set, get) => ({
  // Auth
  currentUser: null,
  authReady: false,

  // Sessions
  sessions: [],
  activeSessionId: null,
  messages: [],
  isStreaming: false,
  currentConsultation: null,
  consultationHistory: [],

  // Model selection
  availableModels: [],
  selectedModel: 'qwen3:8b',

  // Documents
  documents: [],

  // Admin
  stats: null,
  patients: [],
  appointments: [],
  doctors: [],
  medicalRecords: [],

  // Helper untuk mendapatkan token dari state
  getToken: () => get().currentUser?.access_token || null,

  restoreAuth: () => {
    const raw = window.localStorage.getItem(AUTH_STORAGE_KEY)
    if (!raw) {
      set({ currentUser: null, authReady: true })
      return
    }

    try {
      set({ currentUser: JSON.parse(raw), authReady: true })
    } catch (_) {
      window.localStorage.removeItem(AUTH_STORAGE_KEY)
      set({ currentUser: null, authReady: true })
    }
  },

  login: async (username, password) => {
    try {
      const response = await fetch(`${API}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      })

      const payload = await readResponseJson(response)

      if (!response.ok) {
        const d = payload?.detail
        const msg =
          typeof d === 'string'
            ? d
            : Array.isArray(d)
              ? d.map((x) => x.msg || x).join(', ')
              : d
                ? JSON.stringify(d)
                : null
        throw new Error(
          msg || `Login failed (HTTP ${response.status}). Make sure the MindCare backend is running (uvicorn, port 8000).`
        )
      }

      if (!payload?.access_token) {
        throw new Error(
          'Server did not return login data. Start the backend (uvicorn) and make sure the Vite proxy points to the same port.'
        )
      }

      const user = payload
      window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(user))
      set({ currentUser: user })
      toast.success(`Logged in as ${user.full_name}`)
      return user
    } catch (error) {
      toast.error(error.message || 'Login failed')
      throw error
    }
  },

  logout: () => {
    window.localStorage.removeItem(AUTH_STORAGE_KEY)
    set({
      currentUser: null,
      sessions: [],
      activeSessionId: null,
      messages: [],
      currentConsultation: null,
      consultationHistory: [],
      documents: [],
      stats: null,
      patients: [],
      appointments: [],
      doctors: [],
      medicalRecords: [],
    })
  },

  // --- Sessions ---
  fetchSessions: async () => {
    const token = get().getToken()
    try {
      const r = await authFetch(`${API}/sessions`, {}, token)
      if (r.status === 401) { get().logout(); return }
      const data = await r.json()
      set({ sessions: data })
    } catch (e) {
      toast.error('Failed to load sessions')
    }
  },

  createSession: async (patientName) => {
    const token = get().getToken()
    try {
      const { selectedModel } = get()
      const r = await authFetch(`${API}/sessions`, {
        method: 'POST',
        body: JSON.stringify({ patient_name: patientName || null, model: selectedModel })
      }, token)
      const session = await r.json()
      set(state => ({
        sessions: [session, ...state.sessions],
        activeSessionId: session.id,
        messages: []
      }))
      return session
    } catch (e) {
      toast.error('Failed to create new session')
    }
  },

  selectSession: async (sessionId) => {
    const token = get().getToken()
    set({ activeSessionId: sessionId, messages: [], currentConsultation: null, consultationHistory: [] })
    try {
      const r = await authFetch(`${API}/sessions/${sessionId}/messages`, {}, token)
      const msgs = await r.json()
      set({ messages: msgs.map(m => ({ ...m, sources: m.sources || [] })) })
      await get().fetchConsultation(sessionId)
    } catch (e) {
      toast.error('Failed to load messages')
    }
  },

  deleteSession: async (sessionId) => {
    const token = get().getToken()
    try {
      await authFetch(`${API}/sessions/${sessionId}`, { method: 'DELETE' }, token)
      set(state => ({
        sessions: state.sessions.filter(s => s.id !== sessionId),
        activeSessionId: state.activeSessionId === sessionId ? null : state.activeSessionId,
        messages: state.activeSessionId === sessionId ? [] : state.messages
      }))
      toast.success('Session deleted')
    } catch (e) {
      toast.error('Failed to delete session')
    }
  },

  // --- Chat ---
  sendMessage: async (content) => {
    const { activeSessionId, selectedModel } = get()
    const token = get().getToken()
    if (!activeSessionId || !content.trim()) return

    const userMsg = {
      id: `tmp-user-${Date.now()}`,
      role: 'user',
      content,
      sources: [],
      created_at: new Date().toISOString()
    }
    const assistantMsg = {
      id: `tmp-asst-${Date.now()}`,
      role: 'assistant',
      content: '',
      sources: [],
      created_at: new Date().toISOString()
    }

    set(state => ({
      messages: [...state.messages, userMsg, assistantMsg],
      isStreaming: true
    }))

    try {
      const r = await authFetch(`${API}/chat/stream`, {
        method: 'POST',
        body: JSON.stringify({
          session_id: activeSessionId,
          message: content,
          model: selectedModel,
          use_rag: true
        })
      }, token)

      const reader = r.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })

        const lines = buffer.split('\n')
        buffer = lines.pop() || ''

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          try {
            const event = JSON.parse(line.slice(6))
            if (event.type === 'sources') {
              set(state => ({
                messages: state.messages.map(m =>
                  m.id === assistantMsg.id ? { ...m, sources: event.sources } : m
                )
              }))
            } else if (event.type === 'chunk') {
              set(state => ({
                messages: state.messages.map(m =>
                  m.id === assistantMsg.id ? { ...m, content: m.content + event.content } : m
                )
              }))
            } else if (event.type === 'done') {
              set(state => ({
                messages: state.messages.map(m =>
                  m.id === assistantMsg.id ? { ...m, id: event.message_id } : m
                )
              }))
            } else if (event.type === 'error') {
              toast.error(event.message || 'An error occurred')
            }
          } catch (_) {}
        }
      }

      get().fetchSessions()
    } catch (e) {
      toast.error('Failed to send message')
    } finally {
      set({ isStreaming: false })
    }
  },

  fetchConsultation: async (sessionId) => {
    const token = get().getToken()
    try {
      const r = await authFetch(`${API}/sessions/${sessionId}/consultation`, {}, token)
      const data = await r.json()
      set({ currentConsultation: data })
      if (data.patient_id) {
        await get().fetchConsultationHistory(data.patient_id)
      }
    } catch (e) {
      toast.error('Failed to load consultation note')
    }
  },

  fetchConsultationHistory: async (patientId) => {
    const token = get().getToken()
    if (!patientId) {
      set({ consultationHistory: [] })
      return
    }
    try {
      const r = await authFetch(`${API}/sessions/patient/${patientId}/consultations`, {}, token)
      const data = await r.json()
      set({ consultationHistory: data })
    } catch (e) {
      toast.error('Failed to load consultation history')
    }
  },

  saveConsultation: async ({ sessionId, payload }) => {
    const token = get().getToken()
    try {
      const r = await authFetch(`${API}/sessions/${sessionId}/consultation`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }, token)
      if (!r.ok) {
        const err = await r.json()
        throw new Error(err.detail || 'Failed to save consultation')
      }
      const data = await r.json()
      set({ currentConsultation: data })
      await Promise.all([get().fetchSessions(), get().fetchConsultationHistory(data.patient_id)])
      if (payload.status === 'completed') {
        await get().fetchMedicalRecords()
      }
      toast.success(payload.status === 'completed' ? 'Consultation completed' : 'Consultation draft saved')
      return data
    } catch (e) {
      toast.error(e.message || 'Failed to save consultation')
      throw e
    }
  },

  // --- Documents ---
  fetchDocuments: async () => {
    const token = get().getToken()
    try {
      const r = await authFetch(`${API}/documents/list`, {}, token)
      const data = await r.json()
      set({ documents: data })
    } catch (e) {
      toast.error('Failed to load documents')
    }
  },

  uploadDocument: async (file) => {
    const token = get().getToken()
    const form = new FormData()
    form.append('file', file)
    try {
      const r = await authFetch(`${API}/documents/upload`, { method: 'POST', body: form }, token)
      if (!r.ok) {
        const err = await r.json()
        throw new Error(err.detail || 'Upload failed')
      }
      const doc = await r.json()
      set(state => ({ documents: [doc, ...state.documents] }))
      toast.success(`${file.name} uploaded successfully (${doc.chunk_count} chunks)`)
      return doc
    } catch (e) {
      toast.error(e.message || 'Failed to upload document')
      throw e
    }
  },

  deleteDocument: async (docId) => {
    const token = get().getToken()
    try {
      await authFetch(`${API}/documents/${docId}`, { method: 'DELETE' }, token)
      set(state => ({ documents: state.documents.filter(d => d.id !== docId) }))
      toast.success('Document deleted')
    } catch (e) {
      toast.error('Failed to delete document')
    }
  },

  // --- Admin ---
  fetchStats: async () => {
    const token = get().getToken()
    try {
      const r = await authFetch(`${API}/admin/stats`, {}, token)
      const data = await r.json()
      set({ stats: data, availableModels: data.models || [] })
    } catch (e) {
      toast.error('Failed to load statistics')
    }
  },

  // --- Clinic ---
  fetchPatients: async () => {
    const token = get().getToken()
    try {
      const r = await authFetch(`${API}/clinic/patients`, {}, token)
      const data = await r.json()
      set({ patients: data })
    } catch (e) {
      toast.error('Failed to load patients')
    }
  },

  createPatient: async (payload) => {
    const token = get().getToken()
    try {
      const r = await authFetch(`${API}/clinic/patients`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }, token)
      if (!r.ok) {
        const err = await r.json()
        throw new Error(err.detail || 'Failed to create patient')
      }
      await get().fetchPatients()
      await get().fetchStats()
      toast.success('Patient added')
    } catch (e) {
      toast.error(e.message || 'Failed to create patient')
      throw e
    }
  },

  updatePatient: async (id, payload) => {
    const token = get().getToken()
    try {
      const r = await authFetch(`${API}/clinic/patients/${id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }, token)
      if (!r.ok) {
        const err = await r.json()
        throw new Error(err.detail || 'Failed to update patient')
      }
      await get().fetchPatients()
      toast.success('Patient updated')
    } catch (e) {
      toast.error(e.message || 'Failed to update patient')
      throw e
    }
  },

  deletePatient: async (id) => {
    const token = get().getToken()
    try {
      const r = await authFetch(`${API}/clinic/patients/${id}`, { method: 'DELETE' }, token)
      if (!r.ok) {
        const err = await r.json()
        throw new Error(err.detail || 'Failed to delete patient')
      }
      await Promise.all([get().fetchPatients(), get().fetchAppointments(), get().fetchStats()])
      toast.success('Patient deleted')
    } catch (e) {
      toast.error(e.message || 'Failed to delete patient')
      throw e
    }
  },

  fetchAppointments: async () => {
    const token = get().getToken()
    try {
      const r = await authFetch(`${API}/clinic/appointments`, {}, token)
      const data = await r.json()
      set({ appointments: data })
    } catch (e) {
      toast.error('Failed to load appointments')
    }
  },

  createAppointment: async (payload) => {
    const token = get().getToken()
    try {
      const r = await authFetch(`${API}/clinic/appointments`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }, token)
      if (!r.ok) {
        const err = await r.json()
        throw new Error(err.detail || 'Failed to create appointment')
      }
      await Promise.all([get().fetchAppointments(), get().fetchStats()])
      toast.success('Appointment added')
    } catch (e) {
      toast.error(e.message || 'Failed to create appointment')
      throw e
    }
  },

  updateAppointment: async (id, payload) => {
    const token = get().getToken()
    try {
      const r = await authFetch(`${API}/clinic/appointments/${id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }, token)
      if (!r.ok) {
        const err = await r.json()
        throw new Error(err.detail || 'Failed to update appointment')
      }
      await get().fetchAppointments()
      toast.success('Appointment updated')
    } catch (e) {
      toast.error(e.message || 'Failed to update appointment')
      throw e
    }
  },

  deleteAppointment: async (id) => {
    const token = get().getToken()
    try {
      const r = await authFetch(`${API}/clinic/appointments/${id}`, { method: 'DELETE' }, token)
      if (!r.ok) {
        const err = await r.json()
        throw new Error(err.detail || 'Failed to delete appointment')
      }
      await Promise.all([get().fetchAppointments(), get().fetchStats()])
      toast.success('Appointment deleted')
    } catch (e) {
      toast.error(e.message || 'Failed to delete appointment')
      throw e
    }
  },

  fetchDoctors: async () => {
    const token = get().getToken()
    try {
      const r = await authFetch(`${API}/clinic/doctors`, {}, token)
      const data = await r.json()
      set({ doctors: data })
    } catch (e) {
      toast.error('Failed to load doctors')
    }
  },

  fetchMedicalRecords: async () => {
    const token = get().getToken()
    try {
      const r = await authFetch(`${API}/clinic/medical-records`, {}, token)
      const data = await r.json()
      set({ medicalRecords: data })
    } catch (e) {
      toast.error('Failed to load medical records')
    }
  },

  createDoctor: async (payload) => {
    const token = get().getToken()
    try {
      const r = await authFetch(`${API}/clinic/doctors`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }, token)
      if (!r.ok) {
        const err = await r.json()
        throw new Error(err.detail || 'Failed to create doctor')
      }
      await Promise.all([get().fetchDoctors(), get().fetchStats()])
      toast.success('Doctor added')
    } catch (e) {
      toast.error(e.message || 'Failed to create doctor')
      throw e
    }
  },

  updateDoctor: async (id, payload) => {
    const token = get().getToken()
    try {
      const r = await authFetch(`${API}/clinic/doctors/${id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }, token)
      if (!r.ok) {
        const err = await r.json()
        throw new Error(err.detail || 'Failed to update doctor')
      }
      await Promise.all([get().fetchDoctors(), get().fetchPatients()])
      toast.success('Doctor updated')
    } catch (e) {
      toast.error(e.message || 'Failed to update doctor')
      throw e
    }
  },

  deleteDoctor: async (id) => {
    const token = get().getToken()
    try {
      const r = await authFetch(`${API}/clinic/doctors/${id}`, { method: 'DELETE' }, token)
      if (!r.ok) {
        const err = await r.json()
        throw new Error(err.detail || 'Failed to delete doctor')
      }
      await Promise.all([get().fetchDoctors(), get().fetchPatients(), get().fetchAppointments(), get().fetchStats()])
      toast.success('Doctor deleted')
    } catch (e) {
      toast.error(e.message || 'Failed to delete doctor')
      throw e
    }
  },

  setSelectedModel: (model) => set({ selectedModel: model }),
}))
