'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import Link from 'next/link'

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

function getStatus(lastSeen: string): 'online' | 'warning' | 'offline' {
  const diff = Date.now() - new Date(lastSeen).getTime()
  const hours = diff / (1000 * 60 * 60)
  if (hours < 2) return 'online'
  if (hours < 24) return 'warning'
  return 'offline'
}

function StatusDot({ status }: { status: 'online' | 'warning' | 'offline' }) {
  const colors = {
    online: 'bg-emerald-400 shadow-emerald-400/50',
    warning: 'bg-amber-400 shadow-amber-400/50',
    offline: 'bg-red-500 shadow-red-500/50',
  }
  const labels = { online: 'Online', warning: 'Sin reporte reciente', offline: 'Offline' }
  const textColors = { online: 'text-emerald-400', warning: 'text-amber-400', offline: 'text-red-400' }
  return (
    <span className="flex items-center gap-2">
      <span className={`w-2.5 h-2.5 rounded-full shadow-lg ${colors[status]}`} />
      <span className={`text-xs font-medium ${textColors[status]}`}>{labels[status]}</span>
    </span>
  )
}

function timeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 60) return `hace ${mins} min`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `hace ${hrs}h`
  return `hace ${Math.floor(hrs / 24)}d`
}

export default function ServidoresPage() {
  const [servers, setServers] = useState<Server[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  useEffect(() => {
    fetchServers()
  }, [])

  async function fetchServers() {
    setLoading(true)
    const { data } = await supabase
      .from('servers')
      .select('*')
      .order('last_seen', { ascending: false })
    setServers(data || [])
    setLoading(false)
  }

  const filtered = servers.filter(s =>
    s.hostname?.toLowerCase().includes(search.toLowerCase()) ||
    s.ip?.includes(search) ||
    s.os_name?.toLowerCase().includes(search.toLowerCase())
  )

  const online = servers.filter(s => getStatus(s.last_seen) === 'online').length
  const warning = servers.filter(s => getStatus(s.last_seen) === 'warning').length
  const offline = servers.filter(s => getStatus(s.last_seen) === 'offline').length

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full text-gray-400">
        <svg className="animate-spin w-5 h-5 mr-2" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
        </svg>
        <span>Cargando servidores...</span>
      </div>
    )
  }

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white">Servidores monitoreados</h1>
        <p className="text-gray-400 text-sm mt-1">Inventario de servidores con reporte de software y vulnerabilidades</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        <div className="bg-gray-800 border border-gray-600 rounded-xl p-4">
          <div className="text-3xl font-bold text-white">{servers.length}</div>
          <div className="text-sm text-gray-400 mt-1">Total</div>
        </div>
        <div className="bg-emerald-900/40 border border-emerald-600/50 rounded-xl p-4">
          <div className="text-3xl font-bold text-emerald-300">{online}</div>
          <div className="text-sm text-emerald-400/80 mt-1">Online</div>
        </div>
        <div className="bg-amber-900/40 border border-amber-600/50 rounded-xl p-4">
          <div className="text-3xl font-bold text-amber-300">{warning}</div>
          <div className="text-sm text-amber-400/80 mt-1">Sin reporte reciente</div>
        </div>
        <div className="bg-red-900/40 border border-red-600/50 rounded-xl p-4">
          <div className="text-3xl font-bold text-red-300">{offline}</div>
          <div className="text-sm text-red-400/80 mt-1">Offline</div>
        </div>
      </div>

      {/* Search */}
      <div className="mb-4 relative">
        <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
        <input
          type="text"
          placeholder="Buscar por hostname, IP o sistema operativo..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 bg-gray-800 border border-gray-600 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 text-sm"
        />
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <div className="text-center py-16 text-gray-500">
          {servers.length === 0
            ? 'No hay servidores registrados. Ejecutá el script PowerShell en tus servidores.'
            : 'No se encontraron resultados para la búsqueda.'}
        </div>
      ) : (
        <div className="bg-gray-800 border border-gray-600 rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-600 bg-gray-900/50">
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-300 uppercase tracking-wider">Estado</th>
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-300 uppercase tracking-wider">Hostname</th>
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-300 uppercase tracking-wider">IP</th>
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-300 uppercase tracking-wider">Sistema Operativo</th>
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-300 uppercase tracking-wider">Software</th>
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-300 uppercase tracking-wider">Hotfixes</th>
                <th className="text-left px-5 py-3 text-xs font-semibold text-gray-300 uppercase tracking-wider">Ultimo reporte</th>
                <th className="px-5 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-700">
              {filtered.map(server => {
                const status = getStatus(server.last_seen)
                return (
                  <tr key={server.id} className="hover:bg-gray-700/50 transition-colors">
                    <td className="px-5 py-4">
                      <StatusDot status={status} />
                    </td>
                    <td className="px-5 py-4 font-mono text-white font-semibold">
                      {server.hostname}
                    </td>
                    <td className="px-5 py-4 font-mono text-blue-300">
                      {server.ip}
                    </td>
                    <td className="px-5 py-4 text-gray-200 max-w-xs truncate">
                      {server.os_name}
                    </td>
                    <td className="px-5 py-4">
                      <span className="text-white font-semibold">{Array.isArray(server.software) ? server.software.length : 0}</span>
                    </td>
                    <td className="px-5 py-4">
                      <span className="text-white font-semibold">{Array.isArray(server.hotfixes) ? server.hotfixes.length : 0}</span>
                    </td>
                    <td className="px-5 py-4 text-gray-300 text-xs">
                      {server.last_seen ? timeAgo(server.last_seen) : '—'}
                    </td>
                    <td className="px-5 py-4">
                      <Link
                        href={`/servidores/${server.id}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-blue-400 hover:text-white bg-blue-500/10 hover:bg-blue-500/30 border border-blue-500/30 hover:border-blue-400 px-3 py-1.5 rounded-lg transition-all"
                      >
                        Ver detalle →
                      </Link>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
