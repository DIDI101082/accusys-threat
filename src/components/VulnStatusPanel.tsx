'use client'

import { useState, useEffect } from 'react'

interface VulnStatus {
  status: string
  note: string
  assigned_to: string
  updated_at?: string
  updated_by?: string
}

const STATUS_OPTIONS = [
  { value: 'pendiente', label: 'Pendiente',  color: '#6b7280', bg: '#f3f4f6' },
  { value: 'revisada',  label: 'Revisada',   color: '#1d4ed8', bg: '#eff6ff' },
  { value: 'mitigada',  label: 'Mitigada',   color: '#15803d', bg: '#f0fdf4' },
  { value: 'no_aplica', label: 'No aplica',  color: '#92400e', bg: '#fffbeb' },
]

interface Props {
  vulnId: number
  initialStatus: string
  onStatusChange: (status: string) => void
}

export default function VulnStatusPanel({ vulnId, initialStatus, onStatusChange }: Props) {
  const [data, setData]       = useState<VulnStatus>({ status: initialStatus, note: '', assigned_to: '' })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving]   = useState(false)
  const [saved, setSaved]     = useState(false)

  useEffect(() => {
    setLoading(true)
    fetch(`/api/vuln-status?vuln_id=${vulnId}`)
      .then(r => r.json())
      .then(d => {
        setData({
          status:      d.status      ?? 'pendiente',
          note:        d.note        ?? '',
          assigned_to: d.assigned_to ?? '',
          updated_at:  d.updated_at,
          updated_by:  d.updated_by,
        })
        onStatusChange(d.status ?? 'pendiente')
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vulnId])

  async function handleSave() {
    setSaving(true)
    try {
      await fetch('/api/vuln-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vuln_id: vulnId, ...data }),
      })
      onStatusChange(data.status)
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } catch {}
    setSaving(false)
  }

  if (loading) {
    return <div className="text-xs text-ink/40 py-2">Cargando estado...</div>
  }

  const selectedOpt = STATUS_OPTIONS.find(o => o.value === data.status) ?? STATUS_OPTIONS[0]

  return (
    <div className="space-y-3">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-ink/50">
        Gestión interna
      </div>

      {/* Estado */}
      <div>
        <label className="text-xs text-ink/50 mb-1 block">Estado</label>
        <div className="flex gap-2 flex-wrap">
          {STATUS_OPTIONS.map(opt => (
            <button
              key={opt.value}
              onClick={() => setData(d => ({ ...d, status: opt.value }))}
              className="text-xs font-semibold px-3 py-1.5 rounded-full border-2 transition-all"
              style={data.status === opt.value
                ? { color: opt.color, background: opt.bg, borderColor: opt.color }
                : { color: '#9ca3af', background: 'transparent', borderColor: '#e5e7eb' }
              }
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Responsable */}
      <div>
        <label className="text-xs text-ink/50 mb-1 block">Asignado a</label>
        <input
          type="text"
          placeholder="Nombre del responsable..."
          value={data.assigned_to}
          onChange={e => setData(d => ({ ...d, assigned_to: e.target.value }))}
          className="input w-full text-sm"
        />
      </div>

      {/* Nota interna */}
      <div>
        <label className="text-xs text-ink/50 mb-1 block">Nota interna</label>
        <textarea
          placeholder="Agregar comentario o accion tomada..."
          value={data.note}
          onChange={e => setData(d => ({ ...d, note: e.target.value }))}
          rows={3}
          className="input w-full text-sm resize-none"
        />
      </div>

      {/* Ultima actualizacion */}
      {data.updated_at && (
        <div className="text-[10px] text-ink/30">
          Ultima actualizacion: {new Date(data.updated_at).toLocaleString('es-AR', {
            timeZone: 'America/Argentina/Buenos_Aires',
            day: '2-digit', month: '2-digit', year: 'numeric',
            hour: '2-digit', minute: '2-digit',
          })}
          {data.updated_by && ` · ${data.updated_by}`}
        </div>
      )}

      {/* Boton guardar */}
      <button
        onClick={handleSave}
        disabled={saving}
        className="btn btn-primary w-full"
        style={saved ? { background: '#15803d' } : {}}
      >
        {saving ? 'Guardando...' : saved ? '✓ Guardado' : 'Guardar cambios'}
      </button>
    </div>
  )
}
