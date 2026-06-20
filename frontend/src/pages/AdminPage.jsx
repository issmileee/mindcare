import { useEffect } from 'react'
import {
  Activity,
  Cpu,
  Database,
  HardDrive,
  Layers,
  RefreshCw,
  Sparkles,
  Zap,
} from 'lucide-react'
import { useAppStore } from '../stores/appStore'

function Progress({ value, max }) {
  const width = max > 0 ? Math.min(100, (value / max) * 100) : 0
  return (
    <div className="progress">
      <span style={{ width: `${width}%` }} />
    </div>
  )
}

function MetricPanel({ title, value, subtitle, icon }) {
  return (
    <div className="admin-card span-3">
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <div className="eyebrow">{title}</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, margin: '10px 0 8px' }}>{value}</div>
          <div style={{ color: 'var(--text-soft)', fontSize: 13 }}>{subtitle}</div>
        </div>
        <div
          style={{
            width: 44,
            height: 44,
            borderRadius: 16,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'var(--bg-accent-soft)',
            color: 'var(--primary-deep)',
            flexShrink: 0,
          }}
        >
          {icon}
        </div>
      </div>
    </div>
  )
}

export default function AdminPage() {
  const { stats, fetchStats } = useAppStore()

  useEffect(() => {
    fetchStats()
  }, [fetchStats])

  return (
    <div className="page-shell">
      <div className="page-header">
        <div className="page-header__copy">
          <span className="eyebrow">Operations dashboard</span>
          <h1>The admin page is designed to feel like a control center, not just a list of numbers.</h1>
          <p>
            Key information is placed more prominently, stat cards are streamlined, and the color palette
            stays consistent with consultation and knowledge base pages.
          </p>
        </div>

        <button className="primary-btn" onClick={fetchStats}>
          <RefreshCw size={16} />
          Refresh Data
        </button>
      </div>

      {!stats ? (
        <div className="panel" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 320 }}>
          Loading operational stats...
        </div>
      ) : (
        <div className="page-grid-admin">
          <MetricPanel
            title="Sessions"
            value={stats.database.sessions}
            subtitle="Stored consultation sessions"
            icon={<Database size={18} />}
          />
          <MetricPanel
            title="Messages"
            value={stats.database.messages}
            subtitle="All doctor and AI conversations"
            icon={<Layers size={18} />}
          />
          <MetricPanel
            title="Documents"
            value={stats.database.documents}
            subtitle="Active knowledge sources"
            icon={<HardDrive size={18} />}
          />
          <MetricPanel
            title="Chunks"
            value={stats.database.chunks}
            subtitle="Retrieval fragments in vector store"
            icon={<Sparkles size={18} />}
          />

          <section className="admin-card span-5">
            <div className="panel-header">
              <div>
                <div className="panel-title">System health</div>
                <div className="panel-subtitle">CPU, RAM, and active compute load summary.</div>
              </div>
              <Activity size={18} color="var(--primary)" />
            </div>

            <div className="simple-list">
              <div className="note-card" style={{ padding: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ fontWeight: 800 }}>CPU usage</span>
                  <span>{stats.system.cpu_percent}%</span>
                </div>
                <Progress value={stats.system.cpu_percent} max={100} />
              </div>

              <div className="note-card" style={{ padding: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ fontWeight: 800 }}>RAM usage</span>
                  <span>
                    {stats.system.ram_used_gb}GB / {stats.system.ram_total_gb}GB
                  </span>
                </div>
                <Progress value={stats.system.ram_used_gb} max={stats.system.ram_total_gb} />
              </div>

              <div className="note-card" style={{ padding: 14, display: 'flex', alignItems: 'center', gap: 10 }}>
                <Cpu size={18} color="var(--primary-deep)" />
                <div style={{ color: 'var(--text-soft)', lineHeight: 1.7 }}>
                  Sistem ini cocok untuk memantau konsumsi resource backend lokal saat streaming chat dan indexing dokumen.
                </div>
              </div>
            </div>
          </section>

          <section className="admin-card span-7">
            <div className="panel-header">
              <div>
                <div className="panel-title">GPU & inference</div>
                <div className="panel-subtitle">VRAM usage visibility and local model readiness.</div>
              </div>
              <Zap size={18} color="var(--accent)" />
            </div>

            {stats.gpu ? (
              <div className="simple-list">
                <div className="note-card" style={{ padding: 14 }}>
                  <div style={{ fontWeight: 800, marginBottom: 6 }}>{stats.gpu.name}</div>
                  <div style={{ color: 'var(--text-soft)', fontSize: 13, marginBottom: 10 }}>
                    Reserved {stats.gpu.vram_reserved_gb}GB • monitoring for actively running models.
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                    <span>VRAM usage</span>
                    <span>
                      {stats.gpu.vram_used_gb}GB / {stats.gpu.vram_total_gb}GB
                    </span>
                  </div>
                  <Progress value={stats.gpu.vram_used_gb} max={stats.gpu.vram_total_gb} />
                </div>

                <div className="mini-kpis">
                  <div className="metric-card">
                    <small>Default model</small>
                    <strong>{stats.config.default_model}</strong>
                  </div>
                  <div className="metric-card">
                    <small>Embedding model</small>
                    <strong>{stats.config.embedding_model}</strong>
                  </div>
                  <div className="metric-card">
                    <small>Whisper</small>
                    <strong>{stats.config.whisper_model}</strong>
                  </div>
                  <div className="metric-card">
                    <small>Vector store</small>
                    <strong>{stats.config.chroma_path ? 'Ready' : 'Check'}</strong>
                  </div>
                </div>
              </div>
            ) : (
              <div className="note-card" style={{ padding: 16, color: 'var(--text-soft)', lineHeight: 1.7 }}>
              CUDA not detected. Dashboard still shows general metrics, but VRAM monitoring is unavailable.
              </div>
            )}
          </section>

          <section className="admin-card span-7">
            <div className="panel-header">
              <div>
                <div className="panel-title">Configuration snapshot</div>
                <div className="panel-subtitle">Quick reference for environment and models in use.</div>
              </div>
            </div>

            <div className="simple-list admin-scroll">
              {Object.entries(stats.config).map(([key, value]) => (
                <div key={key} className="activity-row">
                  <div>
                    <div className="eyebrow">{key.replace(/_/g, ' ')}</div>
                    <div style={{ fontWeight: 800, marginTop: 6 }}>{String(value)}</div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="admin-card span-5">
            <div className="panel-header">
              <div>
                <div className="panel-title">Available models</div>
                <div className="panel-subtitle">Available models for use in the session sidebar.</div>
              </div>
            </div>

            <div className="simple-list">
              {stats.models.map((model) => (
                <div key={model} className="activity-row">
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 800 }}>{model}</div>
                    <div style={{ color: 'var(--text-soft)', fontSize: 12, marginTop: 4 }}>
                      {model === stats.config.default_model ? 'Default for new sessions' : 'Available for selection'}
                    </div>
                  </div>
                  <span className="soft-chip" style={{ padding: '7px 10px' }}>
                    {model === stats.config.default_model ? 'Default' : 'Ready'}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
