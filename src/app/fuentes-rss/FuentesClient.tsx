'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

interface Feed {
  id: string
  source: string
  url: string
  enabled: boolean
  created_at: string
}

interface Stats {
  [source: string]: { total: number; last: string | null }
}

const SOURCE_COLORS: Record<string, string> = {
  Ubuntu:    '#E95420',
  RedHat:    '#CC0000',
  'NVD/NIST':'#1976D2',
  Microsoft: '#00BCF2',
  Fortinet:  '#EE3124',
  AWS:       '#FF9900',
  ESET:      '#1DACD6',
  'CERT-EU': '#003399',
  ZDI:       '#FF6600',
  CVEFeed:   '#6B46C1',
  VMware:    '#607078',
}

function getColor(source: string) {
  return SOURCE_COLORS[source] ?? '#1ac56e'
}

function formatDate(iso: string | null) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('es-AR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

export default function FuentesClient({ feeds: initialFeeds, stats }: { feeds: Feed[]; stats: Stats }) {
  const router = useRouter()
  const [feeds, setFeeds] = useState<Feed[]>(initialFeeds)
  const [showForm, setShowForm] = useState(false)
  const [newSource, setNewSource] = useState('')
  const [newUrl, setNewUrl] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [togglingId, setTogglingId] = useState<string | null>(null)

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true); setError(null)
    try {
      const res = await fetch('/api/feeds-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source: newSource.trim(), url: newUrl.trim() }),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.error || 'Error al agregar la fuente') }
      else { setFeeds(prev => [...prev, data]); setNewSource(''); setNewUrl(''); setShowForm(false); router.refresh() }
    } catch { setError('Error de conexión') }
    finally { setSaving(false) }
  }

  async function handleDelete(id: string) {
    if (!confirm('¿Eliminar esta fuente?')) return
    setDeletingId(id)
    try {
      await fetch(`/api/feeds-config?id=${id}`, { method: 'DELETE' })
      setFeeds(prev => prev.filter(f => f.id !== id))
      router.refresh()
    } finally { setDeletingId(null) }
  }

  async function handleToggle(feed: Feed) {
    setTogglingId(feed.id)
    try {
      const res = await fetch('/api/feeds-config', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: feed.id, enabled: !feed.enabled }),
      })
      const data = await res.json()
      if (res.ok) setFeeds(prev => prev.map(f => f.id === feed.id ? data : f))
    } finally { setTogglingId(null) }
  }

  return (
    <>
      {/* Page header */}
      <div className="bg-surface border-b border-line/[0.07] px-6 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-display font-bold text-[#0d1b4b]">Fuentes RSS</h1>
          <p className="text-xs text-ink/40 mt-0.5">{feeds.length} fuentes configuradas</p>
        </div>
        <button
          onClick={() => { setShowForm(v => !v); setError(null) }}
          className={showForm ? 'btn btn-ghost' : 'btn btn-accent'}
        >
          {showForm ? '✕ Cancelar' : '+ Agregar fuente'}
        </button>
      </div>

      {/* Page body */}
      <div className="p-6 flex-1">

        {/* Formulario */}
        {showForm && (
          <form onSubmit={handleAdd}
                className="card border border-[#1ac56e]/40 p-5 mb-5 flex gap-3 flex-wrap items-end">
            <div className="flex-1 min-w-[160px]">
              <label className="label">Nombre de la fuente</label>
              <input type="text" value={newSource} onChange={e => setNewSource(e.target.value)}
                     placeholder="Ej: VMware, Cisco…" required className="input" />
            </div>
            <div className="flex-[2] min-w-[280px]">
              <label className="label">URL del feed RSS</label>
              <input type="url" value={newUrl} onChange={e => setNewUrl(e.target.value)}
                     placeholder="https://ejemplo.com/rss.xml" required className="input" />
            </div>
            <button type="submit" disabled={saving}
                    className={`btn ${saving ? 'btn-ghost opacity-60 cursor-not-allowed' : 'btn-primary'}`}>
              {saving ? 'Guardando…' : 'Guardar'}
            </button>
            {error && (
              <p className="w-full text-xs text-red-600 font-semibold">⚠ {error}</p>
            )}
          </form>
        )}

        {/* Lista */}
        <div className="space-y-3">
          {feeds.length === 0 && (
            <div className="card p-10 text-center text-ink/40">
              No hay fuentes configuradas. ¡Agregá la primera!
            </div>
          )}

          {feeds.map(feed => {
            const s = stats[feed.source] ?? { total: 0, last: null }
            const color = getColor(feed.source)

            return (
              <div key={feed.id}
                   className={`card flex items-center gap-4 px-5 py-4 transition-opacity ${
                     feed.enabled ? '' : 'opacity-50'
                   }`}>

                {/* Icono color */}
                <div className="w-11 h-11 rounded-xl shrink-0 flex items-center justify-center"
                     style={{ background: color + '18' }}>
                  <div className="w-3.5 h-3.5 rounded-full" style={{ background: color }} />
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="font-display font-bold text-[15px] text-[#0d1b4b]">
                      {feed.source}
                    </span>
                    {!feed.enabled && (
                      <span className="text-[10px] font-semibold bg-ink/10 text-ink/40 px-2 py-0.5 rounded">
                        DESHABILITADA
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-ink/40 truncate">{feed.url}</div>
                </div>

                {/* Stats */}
                <div className="hidden sm:flex gap-6 shrink-0 text-right">
                  <div>
                    <div className="text-xl font-display font-extrabold" style={{ color }}>
                      {s.total}
                    </div>
                    <div className="text-[10px] text-ink/40 font-medium uppercase tracking-wide">registros</div>
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-ink/70">{formatDate(s.last)}</div>
                    <div className="text-[10px] text-ink/40 font-medium uppercase tracking-wide">última entrada</div>
                  </div>
                </div>

                {/* Acciones */}
                <div className="flex gap-2 shrink-0">
                  <a href={feed.url} target="_blank" rel="noreferrer"
                     className="btn text-xs font-semibold ring-1 whitespace-nowrap"
                     style={{ color, '--tw-ring-color': color + '50' } as React.CSSProperties}>
                    Ver RSS →
                  </a>
                  <button
                    onClick={() => handleToggle(feed)}
                    disabled={togglingId === feed.id}
                    title={feed.enabled ? 'Deshabilitar' : 'Habilitar'}
                    className="btn btn-ghost px-2.5"
                  >
                    {feed.enabled ? '⏸' : '▶'}
                  </button>
                  <button
                    onClick={() => handleDelete(feed.id)}
                    disabled={deletingId === feed.id}
                    title="Eliminar fuente"
                    className="btn btn-ghost px-2.5 text-red-500 hover:bg-red-50"
                  >
                    {deletingId === feed.id ? '…' : '🗑'}
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </>
  )
}
