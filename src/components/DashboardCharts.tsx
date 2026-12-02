'use client'

import {
  AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell,
} from 'recharts'

interface Vuln {
  id: number
  severity: string
  source: string
  published_at: string | null
}

const SEVERITY_COLOR: Record<string, string> = {
  Critical: '#ef4444',
  High:     '#f97316',
  Medium:   '#eab308',
  Low:      '#22c55e',
  Info:     '#6b7280',
}

const SOURCE_COLOR = '#1ac56e'

function getLast30Days() {
  const days: string[] = []
  for (let i = 29; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    days.push(d.toISOString().slice(0, 10))
  }
  return days
}

function formatDayLabel(iso: string) {
  const [, m, d] = iso.split('-')
  return `${d}/${m}`
}

interface TooltipProps {
  active?: boolean
  payload?: { value: number; name?: string; color?: string }[]
  label?: string
}

function CustomTooltip({ active, payload, label }: TooltipProps) {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-surface border border-line/10 rounded-xl px-3 py-2 shadow-lg text-xs">
      <div className="font-semibold text-ink/60 mb-1">{label}</div>
      {payload.map((p, i) => (
        <div key={i} className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full inline-block" style={{ background: p.color }} />
          <span className="text-ink font-medium">{p.value}</span>
          {p.name && p.name !== 'value' && (
            <span className="text-ink/40">{p.name}</span>
          )}
        </div>
      ))}
    </div>
  )
}

export default function DashboardCharts({ vulnerabilities }: { vulnerabilities: Vuln[] }) {
  // — Gráfico 1: vulns por día (últimos 30 días) —
  const days = getLast30Days()
  const countByDay: Record<string, number> = {}
  days.forEach(d => { countByDay[d] = 0 })
  vulnerabilities.forEach(v => {
    if (!v.published_at) return
    const day = v.published_at.slice(0, 10)
    if (day in countByDay) countByDay[day]++
  })
  const trendData = days.map(d => ({
    label: formatDayLabel(d),
    value: countByDay[d],
  }))

  // — Gráfico 2: distribución por severidad —
  const severityOrder = ['Critical', 'High', 'Medium', 'Low', 'Info']
  const countBySeverity: Record<string, number> = {}
  severityOrder.forEach(s => { countBySeverity[s] = 0 })
  vulnerabilities.forEach(v => {
    if (v.severity in countBySeverity) countBySeverity[v.severity]++
  })
  const severityData = severityOrder
    .map(s => ({ label: s, value: countBySeverity[s] }))
    .filter(s => s.value > 0)

  // — Gráfico 3: top 5 fuentes —
  const countBySource: Record<string, number> = {}
  vulnerabilities.forEach(v => {
    countBySource[v.source] = (countBySource[v.source] ?? 0) + 1
  })
  const sourceData = Object.entries(countBySource)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([label, value]) => ({ label, value }))

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">

      {/* Tendencia — ocupa 2 columnas */}
      <div className="card lg:col-span-2 p-5">
        <div className="text-sm font-semibold text-ink/70 mb-4">
          Vulnerabilidades por día <span className="text-ink/30 font-normal">(últimos 30 días)</span>
        </div>
        <ResponsiveContainer width="100%" height={180}>
          <AreaChart data={trendData} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor="#1ac56e" stopOpacity={0.25} />
                <stop offset="95%" stopColor="#1ac56e" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.05)" />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 10, fill: '#9ca3af' }}
              tickLine={false}
              axisLine={false}
              interval={4}
            />
            <YAxis
              allowDecimals={false}
              tick={{ fontSize: 10, fill: '#9ca3af' }}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip content={<CustomTooltip />} />
            <Area
              type="monotone"
              dataKey="value"
              stroke="#1ac56e"
              strokeWidth={2}
              fill="url(#areaGrad)"
              dot={false}
              activeDot={{ r: 4, strokeWidth: 0 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Distribución por severidad */}
      <div className="card p-5">
        <div className="text-sm font-semibold text-ink/70 mb-4">Por severidad</div>
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={severityData} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.05)" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 10, fill: '#9ca3af' }}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              allowDecimals={false}
              tick={{ fontSize: 10, fill: '#9ca3af' }}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip content={<CustomTooltip />} />
            <Bar dataKey="value" radius={[4, 4, 0, 0]}>
              {severityData.map((entry) => (
                <Cell
                  key={entry.label}
                  fill={SEVERITY_COLOR[entry.label] ?? '#6b7280'}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Top 5 fuentes — fila completa pero compacta */}
      <div className="card lg:col-span-3 p-5">
        <div className="text-sm font-semibold text-ink/70 mb-4">Top fuentes RSS</div>
        <ResponsiveContainer width="100%" height={120}>
          <BarChart
            data={sourceData}
            layout="vertical"
            margin={{ top: 0, right: 24, left: 0, bottom: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.05)" horizontal={false} />
            <XAxis
              type="number"
              allowDecimals={false}
              tick={{ fontSize: 10, fill: '#9ca3af' }}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              type="category"
              dataKey="label"
              tick={{ fontSize: 11, fill: '#374151', fontWeight: 500 }}
              tickLine={false}
              axisLine={false}
              width={80}
            />
            <Tooltip content={<CustomTooltip />} />
            <Bar dataKey="value" fill={SOURCE_COLOR} radius={[0, 4, 4, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

    </div>
  )
}
