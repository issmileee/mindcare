import { useState, useRef, useEffect } from 'react'
import { Mic, Square, Upload, X, Loader, User, Edit2, Check } from 'lucide-react'
import toast from 'react-hot-toast'

// Color palette for up to 4 speakers
const SPEAKER_COLORS = [
  { bg: '#e8f2ec', border: '#5c8a6e', text: '#3d6b51', dot: '#5c8a6e' },  // sage (Dokter)
  { bg: '#eff6ff', border: '#3b82f6', text: '#1d4ed8', dot: '#3b82f6' },  // blue (Pasien)
  { bg: '#fef3c7', border: '#d97706', text: '#92400e', dot: '#d97706' },  // amber
  { bg: '#fce7f3', border: '#db2777', text: '#9d174d', dot: '#db2777' },  // pink
]

const DEFAULT_LABELS = ['Doctor', 'Patient', 'Speaker 3', 'Speaker 4']

export default function AudioRecorder({ onTranscribed, onClose }) {
  const [isRecording, setIsRecording] = useState(false)
  const [audioBlob, setAudioBlob] = useState(null)
  const [isTranscribing, setIsTranscribing] = useState(false)
  const [result, setResult] = useState(null)          // transcription result
  const [speakerLabels, setSpeakerLabels] = useState({}) // { "SPEAKER_00": "Dokter", ... }
  const [editingKey, setEditingKey] = useState(null)
  const [editValue, setEditValue] = useState('')
  const [diarizationReady, setDiarizationReady] = useState(null)
  const mediaRecorderRef = useRef(null)
  const chunksRef = useRef([])

  // Check diarization status on mount
  useEffect(() => {
    fetch('/api/audio/diarization-status')
      .then(r => r.json())
      .then(d => setDiarizationReady(d))
      .catch(() => {})
  }, [])

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const recorder = new MediaRecorder(stream, { mimeType: 'audio/webm' })
      chunksRef.current = []
      recorder.ondataavailable = e => { if (e.data.size > 0) chunksRef.current.push(e.data) }
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' })
        setAudioBlob(blob)
        stream.getTracks().forEach(t => t.stop())
      }
      recorder.start()
      mediaRecorderRef.current = recorder
      setIsRecording(true)
      setResult(null)
    } catch (e) {
      toast.error('Cannot access microphone')
    }
  }

  const stopRecording = () => {
    if (mediaRecorderRef.current) {
      mediaRecorderRef.current.stop()
      setIsRecording(false)
    }
  }

  const handleTranscribe = async () => {
    if (!audioBlob) return
    setIsTranscribing(true)
    setResult(null)
    try {
      const form = new FormData()
      form.append('file', audioBlob, 'recording.webm')
      const r = await fetch('/api/audio/transcribe', { method: 'POST', body: form })
      if (!r.ok) throw new Error('Transcription failed')
      const data = await r.json()

      // Init default speaker labels from detected speakers
      if (data.has_diarization && data.segments?.length > 0) {
        const uniqueSpeakers = [...new Set(data.segments.map(s => s.speaker))]
        const labels = {}
        uniqueSpeakers.forEach((spk, i) => {
          labels[spk] = DEFAULT_LABELS[i] || spk
        })
        setSpeakerLabels(labels)
      }

      setResult(data)
      if (!data.text) toast.error('No text detected')
    } catch (e) {
      toast.error('Failed to transcribe audio')
    } finally {
      setIsTranscribing(false)
    }
  }

  const getLabel = (spk) => speakerLabels[spk] || spk
  const getColor = (spk) => {
    const keys = Object.keys(speakerLabels)
    const idx = keys.indexOf(spk)
    return SPEAKER_COLORS[idx % SPEAKER_COLORS.length]
  }

  const startEdit = (spk) => {
    setEditingKey(spk)
    setEditValue(getLabel(spk))
  }

  const saveEdit = () => {
    if (editValue.trim()) {
      setSpeakerLabels(prev => ({ ...prev, [editingKey]: editValue.trim() }))
    }
    setEditingKey(null)
  }

  const handleInsert = () => {
    if (!result) return
    let text = ''
    if (result.has_diarization && result.segments?.length > 0) {
      text = result.segments
        .map(s => `[${getLabel(s.speaker)}] ${s.text}`)
        .join('\n')
    } else {
      text = result.text
    }
    onTranscribed(text)
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink)' }}>Record Consultation Audio</span>
        <button onClick={onClose} style={{ color: 'var(--ink-soft)', padding: 4 }}><X size={15} /></button>
      </div>

      {/* Diarization status badge */}
      {diarizationReady !== null && (
        <div style={{
          fontSize: 11, padding: '4px 10px', borderRadius: 6, display: 'inline-flex', alignItems: 'center', gap: 5,
          background: diarizationReady.ready ? 'var(--sage-pale)' : '#fef9c3',
          color: diarizationReady.ready ? 'var(--sage-dark)' : '#854d0e',
          alignSelf: 'flex-start'
        }}>
          <div style={{ width: 6, height: 6, borderRadius: '50%', background: diarizationReady.ready ? 'var(--sage)' : '#ca8a04' }} />
          {diarizationReady.ready ? '2 speakers detection active' : diarizationReady.message}
        </div>
      )}

      {/* Controls */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        {!isRecording && !audioBlob && !result && (
          <button onClick={startRecording} style={{
            display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', borderRadius: 8,
            background: 'var(--sage)', color: 'white', fontSize: 13, fontWeight: 500
          }}>
            <Mic size={14} /> Start Recording
          </button>
        )}

        {isRecording && (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1 }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--danger)', animation: 'pulse 1s infinite' }} />
              <span style={{ fontSize: 13, color: 'var(--danger)', fontWeight: 500 }}>Recording...</span>
            </div>
            <button onClick={stopRecording} style={{
              display: 'flex', alignItems: 'center', gap: 6, padding: '8px 14px', borderRadius: 8,
              background: 'var(--danger)', color: 'white', fontSize: 13, fontWeight: 500
            }}>
              <Square size={12} /> Stop
            </button>
          </>
        )}

        {audioBlob && !result && (
          <>
            <span style={{ fontSize: 12, color: 'var(--ink-soft)', flex: 1 }}>
              Recording ready · {(audioBlob.size / 1024).toFixed(0)} KB
            </span>
            <button onClick={() => { setAudioBlob(null); setResult(null) }}
              style={{ fontSize: 12, color: 'var(--ink-soft)', padding: '6px 8px' }}>
              Retry
            </button>
            <button onClick={handleTranscribe} disabled={isTranscribing} style={{
              display: 'flex', alignItems: 'center', gap: 6, padding: '8px 14px', borderRadius: 8,
              background: 'var(--sage)', color: 'white', fontSize: 13, fontWeight: 500,
              opacity: isTranscribing ? 0.7 : 1
            }}>
              {isTranscribing
                ? <><Loader size={13} style={{ animation: 'spin 1s linear infinite' }} /> Processing...</>
                : <><Upload size={13} /> Transcription</>}
            </button>
          </>
        )}
      </div>

      {/* Transcription result */}
      {result && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>

          {/* Diarized segments */}
          {result.has_diarization && result.segments?.length > 0 ? (
            <>
              {/* Speaker label editor */}
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {Object.entries(speakerLabels).map(([spk, label]) => {
                  const c = getColor(spk)
                  return editingKey === spk ? (
                    <div key={spk} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <input
                        value={editValue}
                        onChange={e => setEditValue(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && saveEdit()}
                        autoFocus
                        style={{
                          padding: '3px 8px', borderRadius: 6, border: `1px solid ${c.border}`,
                          fontSize: 12, fontWeight: 500, color: c.text, background: c.bg,
                          width: 90, outline: 'none'
                        }}
                      />
                      <button onClick={saveEdit} style={{ color: c.text }}><Check size={12} /></button>
                    </div>
                  ) : (
                    <button key={spk} onClick={() => startEdit(spk)} style={{
                      display: 'flex', alignItems: 'center', gap: 4, padding: '3px 10px', borderRadius: 99,
                      border: `1px solid ${c.border}`, background: c.bg, color: c.text,
                      fontSize: 11, fontWeight: 600
                    }}>
                      <User size={10} /> {label} <Edit2 size={9} style={{ opacity: 0.6 }} />
                    </button>
                  )
                })}
                <span style={{ fontSize: 10, color: 'var(--ink-soft)', alignSelf: 'center' }}>
                  Click name to edit label
                </span>
              </div>

              {/* Segments */}
              <div style={{
                maxHeight: 200, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 6,
                padding: '2px 0'
              }}>
                {result.segments.map((seg, i) => {
                  const c = getColor(seg.speaker)
                  return (
                    <div key={i} style={{
                      display: 'flex', gap: 8, alignItems: 'flex-start',
                      padding: '7px 10px', borderRadius: 8,
                      background: c.bg, border: `1px solid ${c.border}20`
                    }}>
                      <div style={{
                        flexShrink: 0, marginTop: 1, padding: '2px 7px', borderRadius: 99,
                        background: c.dot, color: 'white', fontSize: 10, fontWeight: 600, whiteSpace: 'nowrap'
                      }}>
                        {getLabel(seg.speaker)}
                      </div>
                      <div style={{ flex: 1 }}>
                        <p style={{ fontSize: 13, color: 'var(--ink)', margin: 0, lineHeight: 1.5 }}>
                          {seg.text}
                        </p>
                        <span style={{ fontSize: 10, color: 'var(--ink-soft)' }}>
                          {seg.start.toFixed(1)}s – {seg.end.toFixed(1)}s
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>
            </>
          ) : (
            /* Plain transcript (no diarization) */
            <div style={{
              padding: '10px 12px', borderRadius: 8, background: 'var(--cream)',
              border: '1px solid var(--border)', fontSize: 13, color: 'var(--ink)', lineHeight: 1.6,
              maxHeight: 160, overflow: 'auto'
            }}>
              {result.text}
            </div>
          )}

          {/* Action buttons */}
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={handleInsert} style={{
              flex: 1, padding: '8px 14px', borderRadius: 8,
              background: 'linear-gradient(135deg, var(--sage), var(--sage-dark))',
              color: 'white', fontSize: 13, fontWeight: 500,
              boxShadow: 'var(--shadow-sm)'
            }}>
              Insert into Chat
            </button>
            <button onClick={() => { setResult(null); setAudioBlob(null) }} style={{
              padding: '8px 14px', borderRadius: 8, border: '1px solid var(--border)',
              background: 'var(--cream)', fontSize: 13, color: 'var(--ink-soft)'
            }}>
              Re-record
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
