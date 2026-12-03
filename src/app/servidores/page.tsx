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
    online: 'bg-green-400',
    warning: 'bg-yellow-400',
    offline: 'bg-red-400',
  }
  const labels = { online: 'Online', warning: 'Sin reporte reciente', offline: 'Offline' }
  return (
    <span className="flex items-center gap-1.5">
      <span className={`w-2 h-2 rounded-full ${colors[status]}`} />
      <span className="text-xs text-gray-400">{labels[status]}</span>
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
      <div className="flex items-center justify-center h-full text-gray-500">
        <svg className="animate-spin w-6 h-6 mr-2" fill="none" viewBox="0 0 24 24">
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
        <h1 className="text-2xl font-bold text-gray-100">Servidores monitoreados</h1>
        <p className="text-gray-400 text-sm mt-1">Inventario de servidores con reporte de software y vulnerabilidades</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-4">
          <div className="text-2xl font-bold text-gray-100">{servers.length}</div>
          <div className="text-xs text-gray-400 mt-1">Total</div>
        </div>
        <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-4">
          <div className="text-2xl font-bold text-green-400">{online}</div>
          <div className="text-xs text-gray-400 mt-1">Online</div>
        </div>
        <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-4">
          <div className="text-2xl font-bold text-yellow-400">{warning}</div>
          <div className="text-xs text-gray-400 mt-1">Sin reporte reciente</div>
        </div>
        <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-4">
          <div className="text-2xl font-bold text-red-400">{offline}</div>
          <div className="text-xs text-gray-400 mt-1">Offline</div>
        </div>
      </div>

      {/* Search */}
      <div className="mb-4">
        <input
          type="text"
          placeholder="Buscar por hostname, IP o sistema operativo..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2 text-gray-100 placeholder-gray-500 focus:outline-none focus:border-blue-500 text-sm"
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
        <div className="bg-gray-800/50 border border-gray-700 rounded-lg overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-700 text-gray-400 text-xs uppercase tracking-wider">
                <th className="text-left px-4 py-3">Estado</th>
                <th className="text-left px-4 py-3">Hostname</th>
                <th className="text-left px-4 py-3">IP</th>
                <th className="text-left px-4 py-3">Sistema Operativo</th>
                <th className="text-left px-4 py-3">Software</th>
                <th className="text-left px-4 py-3">Hotfixes</th>
                <th className="text-left px-4 py-3">Ultimo reporte</th>
                <th className="text-left px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-700/50">
              {filtered.map(server => {
                const status = getStatus(server.last_seen)
                return (
                  <tr key={server.id} className="hover:bg-gray-700/30 transition-colors">
                    <td className="px-4 py-3">
                      <StatusDot status={status} />
                    </td>
                    <td className="px-4 py-3 font-mono text-gray-100 font-medium">
                      {server.hostname}
                    </td>
                    <td className="px-4 py-3 font-mono text-gray-300">
                      {server.ip}
                    </td>
                    <td className="px-4 py-3 text-gray-300 max-w-xs truncate">
                      {server.os_name}
                    </td>
                    <td className="px-4 py-3 text-gray-400">
                      {Array.isArray(server.software) ? server.software.length : 0}
                    </td>
                    <td className="px-4 py-3 text-gray-400">
                      {Array.isArray(server.hotfixes) ? server.hotfixes.length : 0}
                    </td>
                    <td className="px-4 py-3 text-gray-400 text-xs">
                      {server.last_seen ? timeAgo(server.last_seen) : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/servidores/${server.id}`}
                        className="text-blue-400 hover:text-blue-300 text-xs font-medium"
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
