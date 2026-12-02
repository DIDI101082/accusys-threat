'use client'

import { useState, useMemo } from 'react'
import VulnStatusPanel from './VulnStatusPanel'

interface Vuln {
  id: number
  title: string
  source: string
  severity: string
  cvss_score: number | null
  cve_ids: string[] | null   // ← fix: puede ser null desde Supabase
  published_at: string | null
  link: string | null
  description: string | null
}

const SOURCE_COLORS: Record<string, string> = {
  Ubuntu:     '#E95420',
  RedHat:     '#CC0000',
  'NVD/NIST': '#1976D2',
  Microsoft:  '#00BCF2',
  Fortinet:   '#EE3124',
  AWS:        '#FF9900',
  ESET:       '#1DACD6',
  'CERT-EU':  '#003399',
  ZDI:        '#FF6600',
  CVEFeed:    '#6B46C1',
}

const SEVERITY_ORDER: Record<string, number> = {
  Critical: 0, High: 1, Medium: 2, Low: 3, Info: 4,
}

const STATUS_LABEL: Record<string, { label: string; color: string; bg: string }> = {
  pendiente:  { label: 'Pendiente',  color: '#6b7280', bg: '#f3f4f6' },
  revisada:   { label: 'Revisada',   color: '#1d4ed8', bg: '#eff6ff' },
  mitigada:   { label: 'Mitigada',   color: '#15803d', bg: '#f0fdf4' },
  no_aplica:  { label: 'No aplica',  color: '#92400e', bg: '#fffbeb' },
}

function SeverityBadge({ severity }: { severity: string }) {
  return <span className={`badge badge-${severity.toLowerCase()}`}>{severity}</span>
}

function StatusBadge({ status }: { status: string }) {
  const s = STATUS_LABEL[status] ?? STATUS_LABEL.pendiente
  return (
    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
          style={{ color: s.color, background: s.bg }}>
      {s.label}
    </span>
  )
}

function formatDate(iso: string | null) {
  if (!iso) return '-'
  return new Date(iso).toLocaleDateString('es-AR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    timeZone: 'America/Argentina/Buenos_Aires',
  })
}

function cvssColor(score: number) {
  if (score >= 9) return 'text-red-600 font-bold'
  if (score >= 7) return 'text-orange-600 font-bold'
  return 'text-yellow-600 font-semibold'
}

function exportCSV(vulns: Vuln[]) {
  const header = ['Severidad', 'CVSS', 'Titulo', 'CVEs', 'Fuente', 'Fecha', 'Link']
  const rows = vulns.map(v => [
    v.severity,
    v.cvss_score?.toFixed(1) ?? '',
    `"${v.title.replace(/"/g, '""')}"`,
    (v.cve_ids ?? []).join(' | '),
    v.source,
    formatDate(v.published_at),
    v.link ?? '',
  ])
  const csv = [header, ...rows].map(r => r.join(',')).join('\n')
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `threat-intel-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

export default function VulnTable({ vulnerabilities }: { vulnerabilities: Vuln[] }) {
  const [selected, setSelected]             = useState<Vuln | null>(null)
  const [filterSeverity, setFilterSeverity] = useState('')
  const [filterSource, setFilterSource]     = useState('')
  const [filterDays, setFilterDays]         = useState('')
  const [filterStatus, setFilterStatus]     = useState('')
  const [search, setSearch]                 = useState('')
  const [sortField, setSortField]           = useState<'severity' | 'cvss' | 'date'>('date')
  const [sortAsc, setSortAsc]               = useState(false)
  const [statusCache, setStatusCache]       = useState<Record<number, string>>({})

  const sources = useMemo(
    () => Array.from(new Set(vulnerabilities.map(v => v.source))).sort(),
    [vulnerabilities]
  )

  const filtered = useMemo(() => {
    const cutoff = filterDays
      ? new Date(Date.now() - Number(filterDays) * 86400_000)
      : null

    return vulnerabilities
      .filter(v => {
        if (filterSeverity && v.severity !== filterSeverity) return false
        if (filterSource && v.source !== filterSource) return false
        if (cutoff && v.published_at && new Date(v.published_at) < cutoff) return false
        if (filterStatus) {
          const st = statusCache[v.id] ?? 'pendiente'
          if (st !== filterStatus) return false
        }
        if (search) {
          const q = search.toLowerCase()
          if (
            !v.title.toLowerCase().includes(q) &&
            !v.description?.toLowerCase().includes(q) &&
            !(v.cve_ids ?? []).some(c => c.toLowerCase().includes(q))
          ) return false
        }
        return true
      })
      .sort((a, b) => {
        let cmp = 0
        if (sortField === 'severity') {
          cmp = (SEVERITY_ORDER[a.severity] ?? 9) - (SEVERITY_ORDER[b.severity] ?? 9)
        } else if (sortField === 'cvss') {
          cmp = (b.cvss_score ?? 0) - (a.cvss_score ?? 0)
        } else {
          cmp = new Date(b.published_at ?? 0).getTime() - new Date(a.published_at ?? 0).getTime()
        }
        return sortAsc ? -cmp : cmp
      })
  }, [vulnerabilities, filterSeverity, filterSource, filterDays, filterStatus, search, sortField, sortAsc, statusCache])

  function toggleSort(field: typeof sortField) {
    if (sortField === field) setSortAsc(a => !a)
    else { setSortField(field); setSortAsc(false) }
  }

  function SortIcon({ field }: { field: typeof sortField }) {
    if (sortField !== field) return <span className="text-ink/20 ml-1">↕</span>
    return <span className="ml-1">{sortAsc ? '↑' : '↓'}</span>
  }

  function handleStatusChange(vulnId: number, newStatus: string) {
    setStatusCache(prev => ({ ...prev, [vulnId]: newStatus }))
  }

  return (
    <>
      {/* Filtros */}
      <div className="flex gap-2 mb-4 flex-wrap items-center">
        <input
          type="text"
          placeholder="Buscar por titulo, CVE o descripcion..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="input flex-1 min-w-[200px]"
        />
        <select value={filterSeverity} onChange={e => setFilterSeverity(e.target.value)} className="input w-auto">
          <option value="">Todas las severidades</option>
          {['Critical', 'High', 'Medium', 'Low', 'Info'].map(s =>
            <option key={s} value={s}>{s}</option>
          )}
        </select>
        <select value={filterSource} onChange={e => setFilterSource(e.target.value)} className="input w-auto">
          <option value="">Todas las fuentes</option>
          {sources.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={filterDays} onChange={e => setFilterDays(e.target.value)} className="input w-auto">
          <option value="">Cualquier fecha</option>
          <option value="1">Ultimo dia</option>
          <option value="7">Ultima semana</option>
          <option value="30">Ultimo mes</option>
        </select>
        <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} className="input w-auto">
          <option value="">Todos los estados</option>
          <option value="pendiente">Pendiente</option>
          <option value="revisada">Revisada</option>
          <option value="mitigada">Mitigada</option>
          <option value="no_aplica">No aplica</option>
        </select>
        <button
          onClick={() => exportCSV(filtered)}
          className="btn btn-ghost flex items-center gap-1.5 whitespace-nowrap"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
          </svg>
          Exportar CSV
        </button>
        {(filterSeverity || filterSource || filterDays || filterStatus || search) && (
          <button
            onClick={() => { setFilterSeverity(''); setFilterSource(''); setFilterDays(''); setFilterStatus(''); setSearch('') }}
            className="btn btn-ghost text-ink/40 hover:text-ink whitespace-nowrap"
          >
            Limpiar filtros
          </button>
        )}
      </div>

      {/* Tabla */}
      <div className="card overflow-hidden">
        <table className="data w-full border-collapse">
          <thead>
            <tr>
              <th onClick={() => toggleSort('severity')} className="cursor-pointer select-none">
                Severidad <SortIcon field="severity" />
              </th>
              <th onClick={() => toggleSort('cvss')} className="cursor-pointer select-none">
                CVSS <SortIcon field="cvss" />
              </th>
              <th>Titulo</th>
              <th>CVE</th>
              <th>Fuente</th>
              <th onClick={() => toggleSort('date')} className="cursor-pointer select-none">
                Fecha <SortIcon field="date" />
              </th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-ink/40">
                  No se encontraron vulnerabilidades con los filtros aplicados
                </td>
              </tr>
            ) : filtered.map(v => (
              <tr
                key={v.id}
                onClick={() => setSelected(v)}
                className="cursor-pointer hover:bg-canvas transition-colors"
              >
                <td><SeverityBadge severity={v.severity} /></td>
                <td>
                  {v.cvss_score != null ? (
                    <span className={cvssColor(v.cvss_score)}>{v.cvss_score.toFixed(1)}</span>
                  ) : <span className="text-ink/30">-</span>}
                </td>
                <td className="max-w-[300px]">
                  <div className="truncate text-sm">{v.title}</div>
                </td>
                <td>
                  <div className="flex flex-wrap gap-1">
                    {(v.cve_ids ?? []).slice(0, 2).map(c => (
                      <span key={c} className="text-[10px] bg-blue-50 text-blue-700 ring-1 ring-blue-200
                                               rounded px-1.5 py-0.5 font-medium">{c}</span>
                    ))}
                    {(v.cve_ids ?? []).length > 2 && (
                      <span className="text-[10px] text-ink/40">+{(v.cve_ids ?? []).length - 2}</span>
                    )}
                  </div>
                </td>
                <td>
                  <span className="text-[11px] font-semibold"
                        style={{ color: SOURCE_COLORS[v.source] ?? '#5a5f72' }}>
                    {v.source}
                  </span>
                </td>
                <td className="text-xs text-ink/40 whitespace-nowrap">{formatDate(v.published_at)}</td>
                <td onClick={e => e.stopPropagation()}>
                  <StatusBadge status={statusCache[v.id] ?? 'pendiente'} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="px-4 py-2.5 border-t border-line/[0.07] bg-canvas text-xs text-ink/40 flex items-center justify-between">
          <span>
            Mostrando <strong className="text-ink/70">{filtered.length}</strong> de{' '}
            <strong className="text-ink/70">{vulnerabilities.length}</strong> vulnerabilidades
          </span>
          {filtered.length !== vulnerabilities.length && (
            <span className="text-[#1ac56e] font-medium">
              {vulnerabilities.length - filtered.length} ocultas por filtros
            </span>
          )}
        </div>
      </div>

      {/* Modal detalle + gestión de estado */}
      {selected && (
        <div
          onClick={() => setSelected(null)}
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="bg-surface rounded-2xl w-full max-w-2xl max-h-[85vh] overflow-hidden flex flex-col shadow-2xl"
          >
            {/* Header */}
            <div className="bg-[#0d1b4b] px-5 py-4 flex items-start justify-between gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-2 flex-wrap">
                  <SeverityBadge severity={selected.severity} />
                  {selected.cvss_score != null && (
                    <span className="text-xs font-bold text-white bg-white/15 px-2 py-0.5 rounded-md">
                      CVSS {selected.cvss_score.toFixed(1)}
                    </span>
                  )}
                  <span className="text-[11px] font-semibold bg-white/10 px-2 py-0.5 rounded-md"
                        style={{ color: SOURCE_COLORS[selected.source] ?? 'rgba(255,255,255,0.7)' }}>
                    {selected.source}
                  </span>
                </div>
                <div className="text-white font-semibold text-[15px] leading-snug">{selected.title}</div>
              </div>
              <button onClick={() => setSelected(null)} className="text-white/50 hover:text-white text-xl leading-none shrink-0">
                ×
              </button>
            </div>

            {/* Body */}
            <div className="p-5 overflow-y-auto flex-1 space-y-4">
              {/* CVEs */}
              {(selected.cve_ids ?? []).length > 0 && (
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-ink/50 mb-2">CVEs identificados</div>
                  <div className="flex flex-wrap gap-1.5">
                    {(selected.cve_ids ?? []).map(c => (
                      <a key={c} href={`https://nvd.nist.gov/vuln/detail/${c}`}
                         target="_blank" rel="noreferrer"
                         className="text-xs bg-blue-50 text-blue-700 ring-1 ring-blue-200
                                    rounded-md px-2.5 py-1 font-semibold hover:bg-blue-100">
                        {c} ↗
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* Descripcion */}
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-ink/50 mb-2">Descripcion</div>
                <p className="text-sm leading-relaxed text-ink/80">
                  {selected.description || 'Sin descripcion disponible.'}
                </p>
              </div>

              <div className="text-xs text-ink/40">Publicado: {formatDate(selected.published_at)}</div>

              {/* Panel de gestión de estado */}
              <div className="border-t border-line/[0.07] pt-4">
                <VulnStatusPanel
                  vulnId={selected.id}
                  initialStatus={statusCache[selected.id] ?? 'pendiente'}
                  onStatusChange={(s) => handleStatusChange(selected.id, s)}
                />
              </div>
            </div>

            {/* Footer */}
            <div className="px-5 py-3 border-t border-line/[0.07] flex justify-end gap-2">
              <button onClick={() => setSelected(null)} className="btn btn-ghost">Cerrar</button>
              {selected.link && (
                <a href={selected.link} target="_blank" rel="noreferrer" className="btn btn-primary">
                  Ver fuente →
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
