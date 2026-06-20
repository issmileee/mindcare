import { useRef, useState } from 'react'
import { File, FileText, Loader, ShieldCheck, Trash2, Upload } from 'lucide-react'
import toast from 'react-hot-toast'
import { useAppStore } from '../stores/appStore'

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function formatDate(value) {
  return new Date(value).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export default function DocumentsPage() {
  const { documents, uploadDocument, deleteDocument } = useAppStore()
  const [isDragging, setIsDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const fileInputRef = useRef(null)

  const totalChunks = documents.reduce((sum, document) => sum + document.chunk_count, 0)
  const totalStorage = documents.reduce((sum, document) => sum + document.file_size, 0)

  const handleFiles = async (files) => {
    const allowed = Array.from(files).filter((file) =>
      file.name.endsWith('.pdf') || file.name.endsWith('.docx') || file.name.endsWith('.txt')
    )

    if (allowed.length !== files.length) {
      toast.error('Only PDF, DOCX, and TXT files are supported')
    }
    if (!allowed.length) return

    setUploading(true)
    for (const file of allowed) {
      try {
        await uploadDocument(file)
      } catch (_) {
        // Toast is handled in store.
      }
    }
    setUploading(false)
  }

  const handleDelete = async (document) => {
    if (!confirm(`Delete "${document.filename}"?`)) return
    await deleteDocument(document.id)
  }

  return (
    <div className="page-shell">
      <div className="page-header">
        <div className="page-header__copy">
          <span className="eyebrow">Knowledge base</span>
          <h1>Clinical documents and AI references, now organized and easy to manage.</h1>
          <p>
            This page has been reworked to make upload, ingestion status, and source quality more visible. Colors
            remain soft so the workspace doesn't feel heavy when managing multiple files.
          </p>
        </div>
      </div>

      <div className="page-grid-docs">
        <section className="panel">
          <div className="panel-header">
            <div>
              <div className="panel-title">Upload clinical knowledge</div>
              <div className="panel-subtitle">Drag files here or select manually to enrich AI responses.</div>
            </div>
            <span className="soft-chip">
              <ShieldCheck size={14} />
              Local index
            </span>
          </div>

          <div
            className="upload-zone"
            onDragOver={(event) => {
              event.preventDefault()
              setIsDragging(true)
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(event) => {
              event.preventDefault()
              setIsDragging(false)
              handleFiles(event.dataTransfer.files)
            }}
            onClick={() => !uploading && fileInputRef.current?.click()}
            style={{
              borderColor: isDragging ? 'var(--primary)' : 'rgba(111, 164, 135, 0.28)',
              background: isDragging ? 'rgba(220, 239, 229, 0.86)' : undefined,
              cursor: uploading ? 'default' : 'pointer',
            }}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.docx,.txt"
              style={{ display: 'none' }}
              onChange={(event) => handleFiles(event.target.files)}
            />

            {uploading ? (
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 10, color: 'var(--primary-deep)' }}>
                <Loader size={20} style={{ animation: 'spin 1s linear infinite' }} />
                Processing documents and building chunks...
              </div>
            ) : (
              <>
                <Upload size={28} style={{ color: 'var(--primary)', marginBottom: 12 }} />
                <div style={{ fontWeight: 800, fontSize: 18, marginBottom: 8 }}>
                  Drag, drop, or click to add documents
                </div>
                <div style={{ color: 'var(--text-soft)', lineHeight: 1.7 }}>
                  Supported formats: PDF, DOCX, TXT. Suitable for SOPs, therapy guidelines, clinical notes, and educational materials.
                </div>
              </>
            )}
          </div>

          <div style={{ marginTop: 18 }}>
            <div className="panel-title" style={{ marginBottom: 12 }}>Indexed documents</div>
            <div className="document-list">
              {documents.length === 0 && (
                <div className="document-row" style={{ justifyContent: 'center', color: 'var(--text-soft)', lineHeight: 1.7 }}>
                  <FileText size={18} />
                  No documents yet. Add references to make AI responses more targeted.
                </div>
              )}

              {documents.map((document) => (
                <div key={document.id} className="document-row">
                  <div
                    style={{
                      width: 42,
                      height: 42,
                      borderRadius: 16,
                      background: 'var(--bg-accent-soft)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'var(--primary-deep)',
                      flexShrink: 0,
                    }}
                  >
                    <File size={18} />
                  </div>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        fontWeight: 800,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {document.filename}
                    </div>
                    <div style={{ color: 'var(--text-soft)', fontSize: 12, marginTop: 5 }}>
                      {formatSize(document.file_size)} • {document.chunk_count} chunks • {formatDate(document.uploaded_at)}
                    </div>
                  </div>

                  <span className="soft-chip" style={{ padding: '7px 10px' }}>
                    {document.chunk_count} chunks
                  </span>

                  <button className="icon-btn" aria-label="Delete document" onClick={() => handleDelete(document)}>
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="panel">
            <div className="panel-title" style={{ marginBottom: 12 }}>Knowledge metrics</div>
            <div className="metrics-list">
              <div className="metric-card">
                <small>Total documents</small>
                <strong>{documents.length}</strong>
                <small>Documents ready for retrieval</small>
              </div>
              <div className="metric-card">
                <small>Total chunks</small>
                <strong>{totalChunks}</strong>
                <small>Active semantic search units</small>
              </div>
              <div className="metric-card">
                <small>Storage used</small>
                <strong>{formatSize(totalStorage || 0)}</strong>
                <small>Cumulative source size</small>
              </div>
            </div>
          </div>

          <div className="panel">
            <div className="panel-title" style={{ marginBottom: 10 }}>Curation notes</div>
            <div className="simple-list">
              {[
                'Use filenames that describe content so they are easy to trace when sources appear in chat.',
                'Split large guidelines into thematic files for more precise retrieval.',
                'Update older documents regularly to keep AI responses relevant to current workflows.',
              ].map((item) => (
                <div key={item} className="note-card" style={{ padding: 14, color: 'var(--text-soft)', lineHeight: 1.7 }}>
                  {item}
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
