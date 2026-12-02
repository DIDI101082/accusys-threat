'use client'

import { useState, useMemo, useCallback } from 'react'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

interface VulnStatus {
  id: number
  vuln_id: number
  status: string
  assigned_to: string | null
  notes: string | null
  updated_at: string | null
}

interface Vuln {
  id: number
  title: string
  description: string | null
  severity: string
  cvss_score: number | null
  source: string | null
  published_at: string | null
  cve_ids: string[] | null
  vuln_status: VulnStatus[]
}

interface Server {
  id: string
  hostname: string
  ip: string | null
  os_name: string | null
  os_version: string | null
  software: { name: string; version: string }[] | null
  last_seen: string | null
}

const SEVERITY_COLOR: Record<string, string> = {
  Critical: '#ef4444',
  High: '#f97316',
  Medium: '#eab308',
  Low: '#22c55e',
  Info: '#6b7280',
}

const STATUS_OPTIONS = ['open', 'in_progress', 'resolved', 'accepted_risk', 'false_positive']
const STATUS_LABEL: Record<string, string> = {
  open: 'Abierta',
  in_progress: 'En proceso',
  resolved: 'Resuelta',
  accepted_risk: 'Riesgo aceptado',
  false_positive: 'Falso positivo',
}

function timeAgo(iso: string | null): string {
  if (!iso) return '-'
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 60) return `hace ${mins}m`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `hace ${hrs}h`
  return `hace ${Math.floor(hrs / 24)}d`
}

// Cruce: busca servidores que posiblemente tengan la vuln
function getAffectedServers(vuln: Vuln, servers: Server[]): Server[] {
  const haystack = `${vuln.title} ${vuln.description ?? ''}`.toLowerCase()

  return servers.filter(server => {
    const keywords: string[] = []
    if (server.os_name) keywords.push(server.os_name.toLowerCase())
    if (server.os_version) keywords.push(server.os_version.toLowerCase())
    ;(server.software ?? []).forEach(s => {
      keywords.push(s.name.toLowerCase())
    })
    return keywords.some(kw => kw.length > 3 && haystack.includes(kw))
  })
}

function SeverityBadge({ severity }: { severity: string }) {
  return (
    <span
      className="text-[10px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap"
      style={{
        color: SEVERITY_COLOR[severity] ?? '#6b7280',
        background: (SEVERITY_COLOR[severity] ?? '#6b7280') + '18',
      }}
    >
      {severity}
    </span>
  )
}

export default function VulnTable({
  vulnerabilities,
  servers = [],
}: {
  vulnerabilities: Vuln[]
  servers?: Server[]
}) {
  const [selected, setSelected] = useState<Vuln | null>(null)
  const [search, setSearch] = useState('')
  const [severityFilter, setSeverityFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [savingStatus, setSavingStatus] = useState(false)
  const [localStatuses, setLocalStatuses] = useState<Record<number, string>>({})
  const [localNotes, setLocalNotes] = useState<Record<number, string>>({})
  const [localAssigned, setLocalAssigned] = useState<Record<number, string>>({})

  const getStatus = useCallback(
    (vuln: Vuln) => {
      return localStatuses[vuln.id] ?? vuln.vuln_status?.[0]?.status ?? 'open'
    },
    [localStatuses]
  )

  const filtered = useMemo(() => {
    return vulnerabilities.filter(v => {
      const matchSearch =
        !search ||
        v.title.toLowerCase().includes(search.toLowerCase()) ||
        (v.cve_ids ?? []).some(c => c.toLowerCase().includes(search.toLowerCase())) ||
        v.source?.toLowerCase().includes(search.toLowerCase())

      const matchSeverity = severityFilter === 'all' || v.severity === severityFilter
      const matchStatus = statusFilter === 'all' || getStatus(v) === statusFilter

      return matchSearch && matchSeverity && matchStatus
    })
  }, [vulnerabilities, search, severityFilter, statusFilter, getStatus])

  const exportCSV = useCallback(() => {
    const headers = ['ID', 'Título', 'Severidad', 'CVSS', 'CVEs', 'Estado', 'Fuente', 'Fecha']
    const rows = filtered.map(v => [
      v.id,
      `"${v.title.replace(/"/g, '""')}"`,
      v.severity,
      v.cvss_score ?? '',
      (v.cve_ids ?? []).join('; '),
      getStatus(v),
      v.source ?? '',
      v.published_at ? new Date(v.published_at).toLocaleDateString('es-AR') : '',
    ])
    const csv = [headers, ...rows].map(r => r.join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `vulnerabilidades-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }, [filtered, getStatus])

  const saveStatus = useCallback(
    async (vuln: Vuln) => {
      setSavingStatus(true)
      try {
        const status = localStatuses[vuln.id] ?? vuln.vuln_status?.[0]?.status ?? 'open'
        const notes = localNotes[vuln.id] ?? vuln.vuln_status?.[0]?.notes ?? ''
        const assigned = localAssigned[vuln.id] ?? vuln.vuln_status?.[0]?.assigned_to ?? ''

        const existing = vuln.vuln_status?.[0]
        if (existing?.id) {
          await supabase
            .from('vuln_status')
            .update({ status, notes, assigned_to: assigned || null, updated_at: new Date().toISOString() })
            .eq('id', existing.id)
        } else {
          await supabase.from('vuln_status').insert({
            vuln_id: vuln.id,
            status,
            notes,
            assigned_to: assigned || null,
          })
        }
      } finally {
        setSavingStatus(false)
      }
    },
    [localStatuses, localNotes, localAssigned]
  )

  const affectedServers = useMemo(
    () => (selected ? getAffectedServers(selected, servers) : []),
    [selected, servers]
  )

  return (
    <>
      {/* Controles */}
      <div className="flex flex-wrap gap-3 items-center mb-4">
        <input
          type="text"
          placeholder="Buscar vuln, CVE, fuente..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="input flex-1 min-w-[200px]"
        />
        <select
          value={severityFilter}
          onChange={e => setSeverityFilter(e.target.value)}
          className="input w-auto"
        >
          <option value="all">Todas las severidades</option>
          {['Critical', 'High', 'Medium', 'Low', 'Info'].map(s => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
          className="input w-auto"
        >
          <option value="all">Todos los estados</option>
          {STATUS_OPTIONS.map(s => (
            <option key={s} value={s}>{STATUS_LABEL[s]}</option>
          ))}
        </select>
        <button onClick={exportCSV} className="btn btn-ghost text-sm">
          ↓ CSV
        </button>
      </div>

      {/* Tabla */}
      <div className="card overflow-hidden">
        <table className="data w-full border-collapse">
          <thead>
            <tr>
              <th className="w-16">Sev.</th>
              <th>Título</th>
              <th className="w-20">CVSS</th>
              <th className="w-32">Estado</th>
              <th className="w-24">Fuente</th>
              <th className="w-24">Fecha</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="text-center py-8 text-ink/40 text-sm">
                  No hay vulnerabilidades que coincidan con los filtros
                </td>
              </tr>
            )}
            {filtered.map(vuln => (
              <tr
                key={vuln.id}
                onClick={() => setSelected(vuln)}
                className="cursor-pointer hover:bg-canvas transition-colors"
              >
                <td>
                  <SeverityBadge severity={vuln.severity} />
                </td>
                <td>
                  <div className="font-medium text-sm leading-snug line-clamp-2">{vuln.title}</div>
                  {(vuln.cve_ids ?? []).length > 0 && (
                    <div className="text-[10px] text-ink/40 mt-0.5">
                      {(vuln.cve_ids ?? []).slice(0, 2).join(', ')}
                      {(vuln.cve_ids ?? []).length > 2 && ` +${(vuln.cve_ids ?? []).length - 2}`}
                    </div>
                  )}
                </td>
                <td>
                  {vuln.cvss_score != null ? (
                    <span
                      className="font-bold text-sm"
                      style={{
                        color:
                          vuln.cvss_score >= 9
                            ? '#ef4444'
                            : vuln.cvss_score >= 7
                            ? '#f97316'
                            : '#eab308',
                      }}
                    >
                      {vuln.cvss_score.toFixed(1)}
                    </span>
                  ) : (
                    <span className="text-ink/30 text-sm">—</span>
                  )}
                </td>
                <td>
                  <span className="text-xs text-ink/60">{STATUS_LABEL[getStatus(vuln)] ?? getStatus(vuln)}</span>
                </td>
                <td className="text-xs text-ink/50 uppercase tracking-wide">{vuln.source ?? '-'}</td>
                <td className="text-xs text-ink/40 whitespace-nowrap">
                  {vuln.published_at
                    ? new Date(vuln.published_at).toLocaleDateString('es-AR', {
                        day: '2-digit',
                        month: '2-digit',
                      })
                    : '-'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="px-4 py-2.5 border-t border-line/[0.07] bg-canvas text-xs text-ink/40">
          {filtered.length} de {vulnerabilities.length} vulnerabilidades
        </div>
      </div>

      {/* Modal */}
      {selected && (
        <div
          onClick={() => setSelected(null)}
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="bg-surface rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl"
          >
            {/* Header modal */}
            <div className="bg-[#0d1b4b] px-5 py-4">
              <div className="flex items-start gap-3 justify-between">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-2 flex-wrap">
                    <SeverityBadge severity={selected.severity} />
                    {selected.cvss_score != null && (
                      <span className="text-white/60 text-xs font-mono">
                        CVSS {selected.cvss_score.toFixed(1)}
                      </span>
                    )}
                    {selected.source && (
                      <span className="text-white/40 text-xs uppercase tracking-wide">
                        {selected.source}
                      </span>
                    )}
                  </div>
                  <div className="text-white font-semibold text-base leading-snug">{selected.title}</div>
                  {selected.published_at && (
                    <div className="text-white/40 text-xs mt-1">
                      {new Date(selected.published_at).toLocaleDateString('es-AR', {
                        day: '2-digit',
                        month: 'long',
                        year: 'numeric',
                      })}
                    </div>
                  )}
                </div>
                <button
                  onClick={() => setSelected(null)}
                  className="text-white/50 hover:text-white text-xl shrink-0"
                >
                  ×
                </button>
              </div>
            </div>

            <div className="overflow-y-auto flex-1 p-5 space-y-5">
              {/* Descripción */}
              {selected.description && (
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-ink/50 mb-2">Descripción</div>
                  <p className="text-sm text-ink/70 leading-relaxed">{selected.description}</p>
                </div>
              )}

              {/* CVEs */}
              {(selected.cve_ids ?? []).length > 0 && (
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-ink/50 mb-2">CVEs</div>
                  <div className="flex flex-wrap gap-2">
                    {(selected.cve_ids ?? []).map(cve => (
                      <a
                        key={cve}
                        href={`https://nvd.nist.gov/vuln/detail/${cve}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs bg-blue-50 text-blue-700 ring-1 ring-blue-200 rounded px-2 py-1 font-semibold hover:bg-blue-100 transition-colors"
                        onClick={e => e.stopPropagation()}
                      >
                        {cve} ↗
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* Servidores posiblemente afectados */}
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-ink/50 mb-2">
                  Servidores posiblemente afectados
                  {servers.length === 0 && (
                    <span className="ml-2 normal-case font-normal text-ink/30">
                      (sin datos de servidores)
                    </span>
                  )}
                  {servers.length > 0 && affectedServers.length > 0 && (
                    <span className="ml-2 text-red-500 normal-case font-bold">
                      {affectedServers.length} detectados
                    </span>
                  )}
                </div>

                {servers.length === 0 ? (
                  <div className="bg-canvas rounded-lg px-4 py-3 text-sm text-ink/40">
                    Ejecutá el script PowerShell en tus servidores para ver el cruce aquí.
                  </div>
                ) : affectedServers.length === 0 ? (
                  <div className="bg-green-50 ring-1 ring-green-200 rounded-lg px-4 py-3 text-sm text-green-700 font-medium">
                    ✓ No se detectaron servidores afectados
                  </div>
                ) : (
                  <div className="space-y-2">
                    {affectedServers.map(server => (
                      <div
                        key={server.id}
                        className="bg-canvas rounded-lg px-4 py-3 flex items-center gap-3"
                      >
                        <div className="w-2 h-2 rounded-full bg-red-400 shrink-0" />
                        <div className="flex-1 min-w-0">
                          <div className="font-semibold text-sm">{server.hostname}</div>
                          <div className="text-xs text-ink/40">
                            {server.ip && <span className="font-mono mr-2">{server.ip}</span>}
                            {server.os_name && <span>{server.os_name}</span>}
                            {server.os_version && <span className="ml-1 text-ink/30">{server.os_version}</span>}
                          </div>
                        </div>
                        <div className="text-[10px] text-ink/30 shrink-0">{timeAgo(server.last_seen)}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Gestión de estado */}
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-ink/50 mb-2">Gestión</div>
                <div className="bg-canvas rounded-xl p-4 space-y-3">
                  <div>
                    <label className="text-xs text-ink/50 mb-1 block">Estado</label>
                    <select
                      value={localStatuses[selected.id] ?? selected.vuln_status?.[0]?.status ?? 'open'}
                      onChange={e =>
                        setLocalStatuses(prev => ({ ...prev, [selected.id]: e.target.value }))
                      }
                      className="input w-full"
                    >
                      {STATUS_OPTIONS.map(s => (
                        <option key={s} value={s}>{STATUS_LABEL[s]}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-ink/50 mb-1 block">Asignado a</label>
                    <input
                      type="text"
                      placeholder="Nombre o email"
                      value={
                        localAssigned[selected.id] ??
                        selected.vuln_status?.[0]?.assigned_to ??
                        ''
                      }
                      onChange={e =>
                        setLocalAssigned(prev => ({ ...prev, [selected.id]: e.target.value }))
                      }
                      className="input w-full"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-ink/50 mb-1 block">Notas</label>
                    <textarea
                      rows={3}
                      placeholder="Observaciones, plan de remediación..."
                      value={
                        localNotes[selected.id] ??
                        selected.vuln_status?.[0]?.notes ??
                        ''
                      }
                      onChange={e =>
                        setLocalNotes(prev => ({ ...prev, [selected.id]: e.target.value }))
                      }
                      className="input w-full resize-none"
                    />
                  </div>
                  <button
                    onClick={() => saveStatus(selected)}
                    disabled={savingStatus}
                    className="btn btn-primary w-full"
                  >
                    {savingStatus ? 'Guardando...' : 'Guardar cambios'}
                  </button>
                </div>
              </div>
            </div>

            <div className="px-5 py-3 border-t border-line/[0.07] flex justify-end">
              <button onClick={() => setSelected(null)} className="btn btn-ghost">
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
