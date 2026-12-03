'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import Link from 'next/link'
import { useParams } from 'next/navigation'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

interface Server {
  id: string
  hostname: string
  ip: string
  os_name: string
  os_version: string
  os_build: string
  software: any[]
  hotfixes: any[]
  last_seen: string
}

interface Vuln {
  id: number
  title: string
  description: string
  severity: string
  cvss_score: number
  cve_ids: string[]
  link: string
  published_at: string
}

const severityColor: Record<string, string> = {
  Critical: 'bg-red-500/25 text-red-300 border-red-500/50',
  High: 'bg-orange-500/25 text-orange-300 border-orange-500/50',
  Medium: 'bg-yellow-500/25 text-yellow-300 border-yellow-500/50',
  Low: 'bg-blue-500/25 text-blue-300 border-blue-500/50',
  Info: 'bg-gray-500/25 text-gray-300 border-gray-500/50',
}

const severityOrder: Record<string, number> = {
  Critical: 0, High: 1, Medium: 2, Low: 3, Info: 4
}

export default function ServerDetailPage() {
  const params = useParams()
  const id = params?.id as string

  const [server, setServer] = useState<Server | null>(null)
  const [vulns, setVulns] = useState<Vuln[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'info' | 'software' | 'hotfixes' | 'vulns'>('info')
  const [softwareSearch, setSoftwareSearch] = useState('')
  const [severityFilter, setSeverityFilter] = useState('all')

  useEffect(() => {
    if (id) fetchData()
  }, [id])

  async function fetchData() {
    setLoading(true)
    const [{ data: srv }, { data: vs }] = await Promise.all([
      supabase.from('servers').select('*').eq('id', id).single(),
      supabase.from('vulnerabilities').select('*').order('cvss_score', { ascending: false }).limit(100)
    ])
    setServer(srv)
    setVulns(vs || [])
    setLoading(false)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full text-gray-400">
        <svg className="animate-spin w-5 h-5 mr-2" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
        </svg>
        Cargando...
      </div>
    )
  }

  if (!server) {
    return (
      <div className="p-6 text-center text-gray-400">
        <p>Servidor no encontrado.</p>
        <Link href="/servidores" className="text-blue-400 hover:underline mt-2 inline-block">← Volver</Link>
      </div>
    )
  }

  const softwareList = Array.isArray(server.software) ? server.software : []
  const hotfixList = Array.isArray(server.hotfixes) ? server.hotfixes : []

  const filteredSoftware = softwareList.filter((s: any) => {
    const name = typeof s === 'string' ? s : (s?.Name || s?.name || JSON.stringify(s))
    return name.toLowerCase().includes(softwareSearch.toLowerCase())
  })

  const filteredVulns = vulns
    .filter(v => severityFilter === 'all' || v.severity === severityFilter)
    .sort((a, b) => (severityOrder[a.severity] ?? 5) - (severityOrder[b.severity] ?? 5))

  const vulnCounts = vulns.reduce((acc, v) => {
    acc[v.severity] = (acc[v.severity] || 0) + 1
    return acc
  }, {} as Record<string, number>)

  const hours = (Date.now() - new Date(server.last_seen).getTime()) / 3600000
  const statusConfig = hours < 2
    ? { color: 'text-emerald-400', bg: 'bg-emerald-400', label: 'Online' }
    : hours < 24
    ? { color: 'text-amber-400', bg: 'bg-amber-400', label: 'Sin reporte reciente' }
    : { color: 'text-red-400', bg: 'bg-red-500', label: 'Offline' }

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <Link href="/servidores" className="inline-flex items-center gap-1.5 text-sm text-gray-400 hover:text-white mb-6 transition-colors">
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
        </svg>
        Volver a servidores
      </Link>

      {/* Header */}
      <div className="flex items-start justify-between mb-6 bg-gray-800 border border-gray-600 rounded-xl p-5">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <span className={`w-3 h-3 rounded-full ${statusConfig.bg}`} />
            <h1 className="text-2xl font-bold text-white font-mono">{server.hostname}</h1>
            <span className={`text-sm font-medium ${statusConfig.color}`}>{statusConfig.label}</span>
          </div>
          <p className="text-gray-400 text-sm ml-6">{server.ip} · {server.os_name} {server.os_version}</p>
        </div>
        <div className="text-right">
          <p className="text-xs text-gray-500">Ultimo reporte</p>
          <p className="text-sm text-gray-200 font-medium">{new Date(server.last_seen).toLocaleString('es-AR')}</p>
        </div>
      </div>

      {/* Summary pills */}
      <div className="flex gap-3 mb-6 flex-wrap">
        {Object.entries(vulnCounts)
          .sort(([a], [b]) => (severityOrder[a] ?? 5) - (severityOrder[b] ?? 5))
          .map(([sev, count]) => (
            <div key={sev} className={`flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-semibold ${severityColor[sev] || severityColor.Info}`}>
              <span>{sev}</span>
              <span className="font-bold">{count}</span>
            </div>
          ))}
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-gray-600 text-xs text-gray-300">
          <span>Software</span>
          <span className="font-bold text-white">{softwareList.length}</span>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-gray-600 text-xs text-gray-300">
          <span>Hotfixes</span>
          <span className="font-bold text-white">{hotfixList.length}</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 border-b border-gray-700">
        {(['info', 'software', 'hotfixes', 'vulns'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2.5 text-sm font-medium transition-colors border-b-2 -mb-px ${
              activeTab === tab
                ? 'border-blue-500 text-blue-400'
                : 'border-transparent text-gray-400 hover:text-white'
            }`}
          >
            {tab === 'info' ? 'Informacion' :
             tab === 'software' ? `Software (${softwareList.length})` :
             tab === 'hotfixes' ? `Hotfixes (${hotfixList.length})` :
             `Vulnerabilidades (${vulns.length})`}
          </button>
        ))}
      </div>

      {/* Tab: Info */}
      {activeTab === 'info' && (
        <div className="grid grid-cols-2 gap-4">
          {[
            { label: 'Hostname', value: server.hostname },
            { label: 'Direccion IP', value: server.ip },
            { label: 'Sistema Operativo', value: server.os_name },
            { label: 'Version OS', value: server.os_version || '-' },
            { label: 'Build OS', value: server.os_build || '-' },
            { label: 'Programas instalados', value: softwareList.length.toString() },
            { label: 'Hotfixes aplicados', value: hotfixList.length.toString() },
            { label: 'Ultimo reporte', value: new Date(server.last_seen).toLocaleString('es-AR') },
          ].map(({ label, value }) => (
            <div key={label} className="bg-gray-800 rounded-xl p-4 border border-gray-600">
              <p className="text-xs text-gray-400 uppercase tracking-wide mb-1">{label}</p>
              <p className="text-white font-semibold font-mono text-sm">{value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Tab: Software */}
      {activeTab === 'software' && (
        <div>
          <div className="relative mb-4">
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              placeholder="Buscar software..."
              value={softwareSearch}
              onChange={e => setSoftwareSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-gray-800 border border-gray-600 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 text-sm"
            />
          </div>
          {filteredSoftware.length === 0 ? (
            <p className="text-gray-500 text-center py-8">No se encontro software</p>
          ) : (
            <div className="bg-gray-800 rounded-xl border border-gray-600 overflow-hidden">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-600 bg-gray-900/50">
                    <th className="text-left px-5 py-3 text-xs font-semibold text-gray-300 uppercase tracking-wider">#</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-gray-300 uppercase tracking-wider">Nombre</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-700">
                  {filteredSoftware.map((s: any, i: number) => {
                    const name = typeof s === 'string' ? s : (s?.Name || s?.name || '-')
                    return (
                      <tr key={i} className="hover:bg-gray-700/50 transition-colors">
                        <td className="px-5 py-2.5 text-xs text-gray-500 w-12">{i + 1}</td>
                        <td className="px-5 py-2.5 text-sm text-gray-200">{name}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab: Hotfixes */}
      {activeTab === 'hotfixes' && (
        <div>
          {hotfixList.length === 0 ? (
            <p className="text-gray-500 text-center py-8">No se registraron hotfixes</p>
          ) : (
            <div className="bg-gray-800 rounded-xl border border-gray-600 overflow-hidden">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-600 bg-gray-900/50">
                    <th className="text-left px-5 py-3 text-xs font-semibold text-gray-300 uppercase tracking-wider">HotFix ID</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-gray-300 uppercase tracking-wider">Descripcion</th>
                    <th className="text-left px-5 py-3 text-xs font-semibold text-gray-300 uppercase tracking-wider">Fecha</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-700">
                  {hotfixList.map((h: any, i: number) => {
                    const hid = typeof h === 'string' ? h : (h?.HotFixID || h?.id || '-')
                    const desc = h?.Description || h?.description || 'Update'
                    const date = h?.InstalledOn || h?.installed_on || '-'
                    return (
                      <tr key={i} className="hover:bg-gray-700/50 transition-colors">
                        <td className="px-5 py-3 text-sm font-mono text-blue-300 font-semibold">{hid}</td>
                        <td className="px-5 py-3 text-sm text-gray-200">{desc}</td>
                        <td className="px-5 py-3 text-xs text-gray-400">{date}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab: Vulnerabilidades */}
      {activeTab === 'vulns' && (
        <div>
          <div className="flex gap-2 mb-4 flex-wrap">
            {['all', 'Critical', 'High', 'Medium', 'Low', 'Info'].map(sev => (
              <button
                key={sev}
                onClick={() => setSeverityFilter(sev)}
                className={`px-3 py-1.5 text-xs font-medium rounded-full border transition-all ${
                  severityFilter === sev
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'border-gray-600 text-gray-300 hover:border-gray-400 hover:text-white'
                }`}
              >
                {sev === 'all' ? 'Todas' : sev}
                {sev !== 'all' && vulnCounts[sev] ? ` (${vulnCounts[sev]})` : ''}
              </button>
            ))}
          </div>
          <p className="text-xs text-gray-500 mb-4">
            Vulnerabilidades recientes del sistema de Threat Intelligence. Para un analisis especifico, cruzar con el software instalado en este servidor.
          </p>
          <div className="space-y-3">
            {filteredVulns.map(vuln => (
              <div key={vuln.id} className="bg-gray-800 rounded-xl border border-gray-600 p-4 hover:border-gray-500 transition-colors">
                <div className="flex items-start justify-between gap-3 mb-2">
                  <h3 className="text-sm font-semibold text-white flex-1">{vuln.title}</h3>
                  <div className="flex items-center gap-2 shrink-0">
                    {vuln.cvss_score && (
                      <span className="text-xs font-mono text-gray-300 bg-gray-700 px-2 py-0.5 rounded">
                        CVSS {vuln.cvss_score.toFixed(1)}
                      </span>
                    )}
                    <span className={`text-xs px-2.5 py-0.5 rounded-full border font-semibold ${severityColor[vuln.severity] || severityColor.Info}`}>
                      {vuln.severity}
                    </span>
                  </div>
                </div>
                {vuln.cve_ids?.length > 0 && (
                  <div className="flex gap-1.5 mb-2 flex-wrap">
                    {vuln.cve_ids.map(cve => (
                      <span key={cve} className="text-xs font-mono bg-blue-900/40 text-blue-300 border border-blue-700/50 px-2 py-0.5 rounded">
                        {cve}
                      </span>
                    ))}
                  </div>
                )}
                {vuln.description && (
                  <p className="text-xs text-gray-400 line-clamp-2 mb-2">{vuln.description}</p>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-xs text-gray-500">
                    {vuln.published_at ? new Date(vuln.published_at).toLocaleDateString('es-AR') : ''}
                  </span>
                  {vuln.link && (
                    <a href={vuln.link} target="_blank" rel="noopener noreferrer"
                      className="text-xs text-blue-400 hover:text-white transition-colors">
                      Ver mas →
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
