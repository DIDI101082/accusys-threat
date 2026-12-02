'use client'

import { useState } from 'react'

interface Vuln {
  id: number
  title: string
  source: string
  severity: string
  cvss_score: number | null
  cve_ids: string[]
  published_at: string | null
  link: string
  description: string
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
}

function SeverityBadge({ severity }: { severity: string }) {
  return <span className={`badge badge-${severity.toLowerCase()}`}>{severity}</span>
}

function formatDate(iso: string | null) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('es-AR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
  })
}

function cvssColor(score: number) {
  if (score >= 9) return 'text-red-600 font-bold'
  if (score >= 7) return 'text-orange-600 font-bold'
  return 'text-yellow-600 font-semibold'
}

export default function VulnTable({ vulnerabilities }: { vulnerabilities: Vuln[] }) {
  const [selected, setSelected] = useState<Vuln | null>(null)
  const [filterSeverity, setFilterSeverity] = useState('')
  const [filterSource, setFilterSource] = useState('')
  const [search, setSearch] = useState('')

  const filtered = vulnerabilities.filter(v => {
    if (filterSeverity && v.severity !== filterSeverity) return false
    if (filterSource && v.source !== filterSource) return false
    if (search) {
      const q = search.toLowerCase()
      if (!v.title.toLowerCase().includes(q) &&
          !v.cve_ids.some(c => c.toLowerCase().includes(q))) return false
    }
    return true
  })

  const sources = Array.from(new Set(vulnerabilities.map(v => v.source))).sort()

  return (
    <>
      {/* Filtros */}
      <div className="flex gap-2 mb-4 flex-wrap">
        <input
          type="text"
          placeholder="Buscar por título o CVE…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="input flex-1 min-w-[180px]"
        />
        <select value={filterSeverity} onChange={e => setFilterSeverity(e.target.value)} className="input w-auto">
          <option value="">Todas las severidades</option>
          {['Critical','High','Medium','Low','Info'].map(s =>
            <option key={s} value={s}>{s}</option>
          )}
        </select>
        <select value={filterSource} onChange={e => setFilterSource(e.target.value)} className="input w-auto">
          <option value="">Todas las fuentes</option>
          {sources.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {/* Tabla */}
      <div className="card overflow-hidden">
        <table className="data w-full border-collapse">
          <thead>
            <tr>
              {['Severidad','CVSS','Título','CVE','Fuente','Fecha'].map(h =>
                <th key={h}>{h}</th>
              )}
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-ink/40">
                  No se encontraron vulnerabilidades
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
                    <span className={cvssColor(v.cvss_score)}>
                      {v.cvss_score.toFixed(1)}
                    </span>
                  ) : <span className="text-ink/30">—</span>}
                </td>
                <td className="max-w-[320px]">
                  <div className="truncate text-sm">{v.title}</div>
                </td>
                <td>
                  <div className="flex flex-wrap gap-1">
                    {v.cve_ids.slice(0, 2).map(c => (
                      <span key={c} className="text-[10px] bg-blue-50 text-blue-700 ring-1 ring-blue-200
                                               rounded px-1.5 py-0.5 font-medium">{c}</span>
                    ))}
                    {v.cve_ids.length > 2 && (
                      <span className="text-[10px] text-ink/40">+{v.cve_ids.length - 2}</span>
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
              </tr>
            ))}
          </tbody>
        </table>

        <div className="px-4 py-2.5 border-t border-line/[0.07] bg-canvas text-xs text-ink/40">
          Mostrando {filtered.length} de {vulnerabilities.length} vulnerabilidades
        </div>
      </div>

      {/* Modal detalle */}
      {selected && (
        <div
          onClick={() => setSelected(null)}
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="bg-surface rounded-2xl w-full max-w-xl max-h-[80vh] overflow-hidden flex flex-col shadow-2xl"
          >
            {/* Modal header */}
            <div className="bg-[#0d1b4b] px-5 py-4 flex items-start justify-between gap-3">
              <div>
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
              <button
                onClick={() => setSelected(null)}
                className="text-white/50 hover:text-white text-xl leading-none shrink-0"
              >×</button>
            </div>

            {/* Modal body */}
            <div className="p-5 overflow-y-auto flex-1 space-y-4">
              {selected.cve_ids.length > 0 && (
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-ink/50 mb-2">
                    CVEs identificados
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {selected.cve_ids.map(c => (
                      <a key={c} href={`https://nvd.nist.gov/vuln/detail/${c}`}
                         target="_blank" rel="noreferrer"
                         className="text-xs bg-blue-50 text-blue-700 ring-1 ring-blue-200
                                    rounded-md px-2.5 py-1 font-semibold hover:bg-blue-100">
                        {c}
                      </a>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-ink/50 mb-2">
                  Descripción
                </div>
                <p className="text-sm leading-relaxed text-ink/80">
                  {selected.description || 'Sin descripción disponible.'}
                </p>
              </div>

              <div className="text-xs text-ink/40">
                📅 {formatDate(selected.published_at)}
              </div>
            </div>

            {/* Modal footer */}
            <div className="px-5 py-3 border-t border-line/[0.07] flex justify-end gap-2">
              <button onClick={() => setSelected(null)} className="btn-ghost btn">Cerrar</button>
              <a href={selected.link} target="_blank" rel="noreferrer"
                 className="btn btn-primary">
                Ver fuente →
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
