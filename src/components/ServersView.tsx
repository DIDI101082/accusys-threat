'use client'

import { useState, useMemo } from 'react'

interface Server {
  id: string
  hostname: string
  ip: string | null
  os_name: string | null
  os_version: string | null
  os_build: string | null
  software: { name: string; version: string }[] | null
  hotfixes: string[] | null
  last_seen: string | null
  created_at: string | null
}

interface Vuln {
  id: number
  title: string
  severity: string
  cvss_score: number | null
  cve_ids: string[] | null
  published_at: string | null
  description: string | null
}

const SEVERITY_COLOR: Record<string, string> = {
  Critical: '#ef4444',
  High:     '#f97316',
  Medium:   '#eab308',
  Low:      '#22c55e',
  Info:     '#6b7280',
}

function timeAgo(iso: string | null): string {
  if (!iso) return 'nunca'
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'hace un momento'
  if (mins < 60) return `hace ${mins} min`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `hace ${hrs}h`
  const days = Math.floor(hrs / 24)
  return `hace ${days}d`
}

function isOnline(iso: string | null): boolean {
  if (!iso) return false
  return Date.now() - new Date(iso).getTime() < 2 * 3600 * 1000 // online si visto hace < 2h
}

// Cruce: busca vulns que coincidan con el servidor
function getAffectedVulns(server: Server, vulns: Vuln[]): Vuln[] {
  const keywords: string[] = []

  if (server.os_name) keywords.push(server.os_name.toLowerCase())
  if (server.os_version) keywords.push(server.os_version.toLowerCase())
  ;(server.software ?? []).forEach(s => {
    keywords.push(s.name.toLowerCase())
    if (s.version) keywords.push(`${s.name.toLowerCase()} ${s.version.split('.')[0]}`)
  })

  return vulns.filter(v => {
    const haystack = `${v.title} ${v.description ?? ''}`.toLowerCase()
    return keywords.some(kw => kw.length > 3 && haystack.includes(kw))
  }).sort((a, b) => {
    const order: Record<string, number> = { Critical: 0, High: 1, Medium: 2, Low: 3, Info: 4 }
    return (order[a.severity] ?? 9) - (order[b.severity] ?? 9)
  })
}

function SeverityBadge({ severity }: { severity: string }) {
  return (
    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full"
          style={{ color: SEVERITY_COLOR[severity] ?? '#6b7280',
                   background: (SEVERITY_COLOR[severity] ?? '#6b7280') + '18' }}>
      {severity}
    </span>
  )
}

export default function ServersView({ servers, vulnerabilities }: { servers: Server[]; vulnerabilities: Vuln[] }) {
  const [selected, setSelected] = useState<Server | null>(null)
  const [search, setSearch] = useState('')

  const filtered = useMemo(() =>
    servers.filter(s =>
      !search ||
      s.hostname.toLowerCase().includes(search.toLowerCase()) ||
      s.ip?.includes(search) ||
      s.os_name?.toLowerCase().includes(search.toLowerCase())
    ), [servers, search])

  const affectedVulns = useMemo(() =>
    selected ? getAffectedVulns(selected, vulnerabilities) : [],
    [selected, vulnerabilities])

  const totalAffected = useMemo(() =>
    servers.filter(s => getAffectedVulns(s, vulnerabilities).length > 0).length,
    [servers, vulnerabilities])

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Servidores</h1>
          <div style={{ fontSize: 12, color: 'var(--gray-400)', marginTop: 2 }}>
            {servers.length} servidores registrados · {totalAffected} con vulnerabilidades activas
          </div>
        </div>
      </div>

      <div className="page-body">
        {/* Stats rápidos */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          {[
            { label: 'Total',     value: servers.length,                                          color: 'text-[#0d1b4b]', bg: 'bg-[#0d1b4b]/5',  ring: 'ring-[#0d1b4b]/10' },
            { label: 'Online',    value: servers.filter(s => isOnline(s.last_seen)).length,       color: 'text-[#1ac56e]', bg: 'bg-green-50',       ring: 'ring-green-200' },
            { label: 'Con vulns', value: totalAffected,                                           color: 'text-red-600',   bg: 'bg-red-50',         ring: 'ring-red-200' },
            { label: 'Sin reporte', value: servers.filter(s => !isOnline(s.last_seen)).length,   color: 'text-gray-400',  bg: 'bg-gray-50',        ring: 'ring-gray-200' },
          ].map(c => (
            <div key={c.label} className={`card ${c.bg} ring-1 ${c.ring} px-5 py-4`}>
              <div className="text-[11px] font-medium text-ink/50 mb-1">{c.label}</div>
              <div className={`text-3xl font-display font-extrabold ${c.color} leading-none`}>{c.value}</div>
            </div>
          ))}
        </div>

        {/* Filtro */}
        <div className="mb-4">
          <input
            type="text"
            placeholder="Buscar por hostname, IP o SO..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="input w-full max-w-sm"
          />
        </div>

        {/* Tabla de servidores */}
        {servers.length === 0 ? (
          <div className="card p-12 text-center">
            <div className="text-4xl mb-4">🖥️</div>
            <div className="font-bold text-lg text-ink mb-2">No hay servidores registrados</div>
            <div className="text-sm text-ink/40">
              Ejecutá el script PowerShell en un servidor para empezar a ver datos aquí.
            </div>
          </div>
        ) : (
          <div className="card overflow-hidden">
            <table className="data w-full border-collapse">
              <thead>
                <tr>
                  <th>Estado</th>
                  <th>Hostname</th>
                  <th>IP</th>
                  <th>Sistema Operativo</th>
                  <th>Software</th>
                  <th>Vulns</th>
                  <th>Último reporte</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(server => {
                  const vulns = getAffectedVulns(server, vulnerabilities)
                  const critCount = vulns.filter(v => v.severity === 'Critical').length
                  const highCount = vulns.filter(v => v.severity === 'High').length
                  const online = isOnline(server.last_seen)

                  return (
                    <tr
                      key={server.id}
                      onClick={() => setSelected(server)}
                      className="cursor-pointer hover:bg-canvas transition-colors"
                    >
                      <td>
                        <span className={`inline-flex items-center gap-1.5 text-[11px] font-semibold
                          ${online ? 'text-green-600' : 'text-gray-400'}`}>
                          <span className={`w-2 h-2 rounded-full ${online ? 'bg-green-500' : 'bg-gray-300'}`} />
                          {online ? 'Online' : 'Offline'}
                        </span>
                      </td>
                      <td className="font-semibold text-sm">{server.hostname}</td>
                      <td className="text-xs text-ink/50 font-mono">{server.ip ?? '-'}</td>
                      <td className="text-xs">
                        <div className="font-medium">{server.os_name ?? '-'}</div>
                        {server.os_version && (
                          <div className="text-ink/40">{server.os_version}</div>
                        )}
                      </td>
                      <td className="text-xs text-ink/50">
                        {(server.software ?? []).length} programas
                      </td>
                      <td>
                        {vulns.length === 0 ? (
                          <span className="text-xs text-ink/30">—</span>
                        ) : (
                          <div className="flex items-center gap-1 flex-wrap">
                            {critCount > 0 && (
                              <span className="text-[10px] font-bold bg-red-50 text-red-600 ring-1 ring-red-200 px-1.5 py-0.5 rounded-full">
                                {critCount} Crit
                              </span>
                            )}
                            {highCount > 0 && (
                              <span className="text-[10px] font-bold bg-orange-50 text-orange-600 ring-1 ring-orange-200 px-1.5 py-0.5 rounded-full">
                                {highCount} High
                              </span>
                            )}
                            {vulns.length - critCount - highCount > 0 && (
                              <span className="text-[10px] text-ink/40">
                                +{vulns.length - critCount - highCount}
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="text-xs text-ink/40 whitespace-nowrap">
                        {timeAgo(server.last_seen)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <div className="px-4 py-2.5 border-t border-line/[0.07] bg-canvas text-xs text-ink/40">
              {filtered.length} de {servers.length} servidores
            </div>
          </div>
        )}
      </div>

      {/* Modal detalle servidor */}
      {selected && (
        <div onClick={() => setSelected(null)}
             className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div onClick={e => e.stopPropagation()}
               className="bg-surface rounded-2xl w-full max-w-2xl max-h-[85vh] overflow-hidden flex flex-col shadow-2xl">

            {/* Header */}
            <div className="bg-[#0d1b4b] px-5 py-4 flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className={`w-2.5 h-2.5 rounded-full ${isOnline(selected.last_seen) ? 'bg-[#1ac56e]' : 'bg-gray-400'}`} />
                  <span className="text-white/60 text-xs">{isOnline(selected.last_seen) ? 'Online' : 'Offline'}</span>
                </div>
                <div className="text-white font-bold text-lg">{selected.hostname}</div>
                <div className="text-white/50 text-xs mt-0.5">{selected.ip ?? 'IP no registrada'}</div>
              </div>
              <button onClick={() => setSelected(null)} className="text-white/50 hover:text-white text-xl">×</button>
            </div>

            <div className="p-5 overflow-y-auto flex-1 space-y-5">
              {/* Info del SO */}
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-ink/50 mb-2">Sistema Operativo</div>
                <div className="bg-canvas rounded-lg px-4 py-3 text-sm space-y-1">
                  <div><span className="text-ink/40">Nombre:</span> <span className="font-medium">{selected.os_name ?? '-'}</span></div>
                  <div><span className="text-ink/40">Versión:</span> <span className="font-medium">{selected.os_version ?? '-'}</span></div>
                  <div><span className="text-ink/40">Build:</span> <span className="font-mono text-xs">{selected.os_build ?? '-'}</span></div>
                  <div><span className="text-ink/40">Último reporte:</span> <span className="font-medium">{timeAgo(selected.last_seen)}</span></div>
                </div>
              </div>

              {/* Vulnerabilidades detectadas */}
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-ink/50 mb-2">
                  Vulnerabilidades posiblemente activas
                  {affectedVulns.length > 0 && (
                    <span className="ml-2 text-red-500 normal-case font-bold">{affectedVulns.length} detectadas</span>
                  )}
                </div>
                {affectedVulns.length === 0 ? (
                  <div className="bg-green-50 ring-1 ring-green-200 rounded-lg px-4 py-3 text-sm text-green-700 font-medium">
                    ✓ No se detectaron vulnerabilidades activas para este servidor
                  </div>
                ) : (
                  <div className="space-y-2">
                    {affectedVulns.slice(0, 10).map(v => (
                      <div key={v.id} className="bg-canvas rounded-lg px-4 py-3 flex items-start gap-3">
                        <div className="shrink-0 mt-0.5">
                          <SeverityBadge severity={v.severity} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium text-ink leading-snug truncate">{v.title}</div>
                          {(v.cve_ids ?? []).length > 0 && (
                            <div className="flex gap-1 mt-1 flex-wrap">
                              {(v.cve_ids ?? []).slice(0, 3).map(c => (
                                <a key={c} href={`https://nvd.nist.gov/vuln/detail/${c}`}
                                   target="_blank" rel="noreferrer"
                                   className="text-[10px] bg-blue-50 text-blue-700 ring-1 ring-blue-200 rounded px-1.5 py-0.5 font-semibold hover:bg-blue-100">
                                  {c}
                                </a>
                              ))}
                            </div>
                          )}
                        </div>
                        {v.cvss_score != null && (
                          <div className="text-xs font-bold shrink-0"
                               style={{ color: v.cvss_score >= 9 ? '#ef4444' : v.cvss_score >= 7 ? '#f97316' : '#eab308' }}>
                            {v.cvss_score.toFixed(1)}
                          </div>
                        )}
                      </div>
                    ))}
                    {affectedVulns.length > 10 && (
                      <div className="text-xs text-ink/40 text-center pt-1">
                        +{affectedVulns.length - 10} vulnerabilidades más
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Software instalado */}
              {(selected.software ?? []).length > 0 && (
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-ink/50 mb-2">
                    Software instalado ({(selected.software ?? []).length} programas)
                  </div>
                  <div className="bg-canvas rounded-lg overflow-hidden">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-line/[0.07]">
                          <th className="text-left px-3 py-2 text-ink/40 font-medium">Nombre</th>
                          <th className="text-left px-3 py-2 text-ink/40 font-medium">Versión</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(selected.software ?? []).slice(0, 20).map((s, i) => (
                          <tr key={i} className="border-b border-line/[0.04] last:border-0">
                            <td className="px-3 py-1.5 font-medium">{s.name}</td>
                            <td className="px-3 py-1.5 text-ink/50 font-mono">{s.version || '-'}</td>
                          </tr>
                        ))}
                        {(selected.software ?? []).length > 20 && (
                          <tr>
                            <td colSpan={2} className="px-3 py-2 text-ink/30 text-center">
                              +{(selected.software ?? []).length - 20} más
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Hotfixes */}
              {(selected.hotfixes ?? []).length > 0 && (
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-ink/50 mb-2">
                    Parches instalados ({(selected.hotfixes ?? []).length})
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {(selected.hotfixes ?? []).slice(0, 30).map(h => (
                      <span key={h} className="text-[10px] bg-blue-50 text-blue-600 ring-1 ring-blue-100 rounded px-2 py-0.5 font-mono">
                        {h}
                      </span>
                    ))}
                    {(selected.hotfixes ?? []).length > 30 && (
                      <span className="text-[10px] text-ink/30">+{(selected.hotfixes ?? []).length - 30} más</span>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="px-5 py-3 border-t border-line/[0.07] flex justify-end">
              <button onClick={() => setSelected(null)} className="btn btn-ghost">Cerrar</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
