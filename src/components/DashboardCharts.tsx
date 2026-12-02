'use client'

import {
  AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell, LineChart, Line, Legend,
} from 'recharts'

interface Vuln {
  id: number
  severity: string
  source: string
  published_at: string | null
  cvss_score: number | null
}

// ─── Colores ───────────────────────────────────────────────────────────────
const SEVERITY_COLOR: Record<string, string> = {
  Critical: '#ef4444',
  High:     '#f97316',
  Medium:   '#eab308',
  Low:      '#22c55e',
  Info:     '#6b7280',
}
const SEVERITY_ORDER = ['Critical', 'High', 'Medium', 'Low', 'Info']

// SLA en horas por severidad
const SLA_HOURS: Record<string, number> = {
  Critical: 24,
  High:     72,
  Medium:   168, // 7 días
  Low:      720, // 30 días
}

// ─── Helpers ───────────────────────────────────────────────────────────────
function getLast30Days() {
  const days: string[] = []
  for (let i = 29; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    days.push(d.toISOString().slice(0, 10))
  }
  return days
}

function getLast8Weeks() {
  const weeks: string[] = []
  for (let i = 7; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i * 7)
    const dd = String(d.getDate()).padStart(2, '0')
    const mm = String(d.getMonth() + 1).padStart(2, '0')
    weeks.push(`${dd}/${mm}`)
  }
  return weeks
}

function formatDayLabel(iso: string) {
  const [, m, d] = iso.split('-')
  return `${d}/${m}`
}

interface TooltipProps {
  active?: boolean
  payload?: { value: number; name?: string; color?: string; dataKey?: string }[]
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

// ─── Heatmap fuente × severidad ────────────────────────────────────────────
function Heatmap({ vulnerabilities }: { vulnerabilities: Vuln[] }) {
  const sources = Array.from(new Set(vulnerabilities.map(v => v.source))).sort()

  // matriz [source][severity] = count
  const matrix: Record<string, Record<string, number>> = {}
  sources.forEach(s => {
    matrix[s] = {}
    SEVERITY_ORDER.forEach(sev => { matrix[s][sev] = 0 })
  })
  vulnerabilities.forEach(v => {
    if (matrix[v.source] && SEVERITY_ORDER.includes(v.severity)) {
      matrix[v.source][v.severity]++
    }
  })

  // máximo para escalar el color
  const maxVal = Math.max(1, ...sources.flatMap(s =>
    SEVERITY_ORDER.map(sev => matrix[s][sev])
  ))

  function cellBg(severity: string, count: number): string {
    if (count === 0) return 'rgba(0,0,0,0.04)'
    const base = SEVERITY_COLOR[severity] ?? '#6b7280'
    const opacity = 0.15 + (count / maxVal) * 0.75
    // convertir hex a rgb
    const r = parseInt(base.slice(1, 3), 16)
    const g = parseInt(base.slice(3, 5), 16)
    const b = parseInt(base.slice(5, 7), 16)
    return `rgba(${r},${g},${b},${opacity})`
  }

  function cellText(count: number): string {
    return count === 0 ? '' : String(count)
  }

  return (
    <div className="card p-5 lg:col-span-2">
      <div className="text-sm font-semibold text-ink/70 mb-4">
        Heatmap fuente × severidad
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs border-separate" style={{ borderSpacing: 3 }}>
          <thead>
            <tr>
              <th className="text-left text-ink/40 font-medium pr-3 pb-1 w-24">Fuente</th>
              {SEVERITY_ORDER.map(s => (
                <th key={s} className="text-center font-semibold pb-1" style={{ color: SEVERITY_COLOR[s] }}>
                  {s}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sources.map(source => (
              <tr key={source}>
                <td className="text-ink/60 font-medium pr-3 py-1 truncate max-w-[90px]" title={source}>
                  {source}
                </td>
                {SEVERITY_ORDER.map(sev => {
                  const count = matrix[source][sev]
                  return (
                    <td key={sev}
                        className="text-center font-bold rounded"
                        style={{
                          background: cellBg(sev, count),
                          color: count === 0 ? 'transparent' : '#1a1a2e',
                          minWidth: 36,
                          height: 28,
                        }}>
                      {cellText(count)}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ─── SLA por severidad ─────────────────────────────────────────────────────
function SlaPanel({ vulnerabilities }: { vulnerabilities: Vuln[] }) {
  const now = Date.now()

  const stats = SEVERITY_ORDER.filter(s => s !== 'Info').map(sev => {
    const sevVulns = vulnerabilities.filter(v => v.severity === sev && v.published_at)
    const slaHours = SLA_HOURS[sev] ?? 999999
    const inTime = sevVulns.filter(v => {
      const ageMs = now - new Date(v.published_at!).getTime()
      return ageMs <= slaHours * 3_600_000
    }).length
    const total = sevVulns.length
    const pct = total === 0 ? 0 : Math.round((inTime / total) * 100)
    return { sev, total, inTime, pct, slaLabel: slaHours >= 720 ? '30d' : slaHours >= 168 ? '7d' : `${slaHours}h` }
  })

  return (
    <div className="card p-5">
      <div className="text-sm font-semibold text-ink/70 mb-4">
        SLA de detección <span className="text-ink/30 font-normal">(vulns dentro de plazo)</span>
      </div>
      <div className="space-y-3">
        {stats.map(({ sev, total, inTime, pct, slaLabel }) => (
          <div key={sev}>
            <div className="flex justify-between items-center mb-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold" style={{ color: SEVERITY_COLOR[sev] }}>{sev}</span>
                <span className="text-[10px] text-ink/30">SLA {slaLabel}</span>
              </div>
              <div className="text-xs text-ink/60">
                <span className="font-bold text-ink">{inTime}</span>/{total}
                <span className="ml-1 font-semibold" style={{ color: pct >= 80 ? '#22c55e' : pct >= 50 ? '#eab308' : '#ef4444' }}>
                  ({pct}%)
                </span>
              </div>
            </div>
            <div className="h-2 rounded-full bg-black/5 overflow-hidden">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${pct}%`,
                  background: pct >= 80 ? '#22c55e' : pct >= 50 ? '#eab308' : '#ef4444',
                }}
              />
            </div>
          </div>
        ))}
      </div>
      <div className="mt-4 pt-3 border-t border-line/[0.07] text-[10px] text-ink/30">
        SLA = tiempo desde publicación hasta hoy. Critical: 24h · High: 72h · Medium: 7d · Low: 30d
      </div>
    </div>
  )
}

// ─── Evolución por semana ──────────────────────────────────────────────────
function WeeklyEvolution({ vulnerabilities }: { vulnerabilities: Vuln[] }) {
  const weeks = getLast8Weeks()

  // Agrupar por semana (últimas 8 semanas)
  const weekData = weeks.map((label, i) => {
    const start = new Date()
    start.setDate(start.getDate() - (7 - i) * 7)
    start.setHours(0, 0, 0, 0)
    const end = new Date(start)
    end.setDate(end.getDate() + 7)

    const inWeek = vulnerabilities.filter(v => {
      if (!v.published_at) return false
      const d = new Date(v.published_at)
      return d >= start && d < end
    })

    const counts: Record<string, number> = { Critical: 0, High: 0, Medium: 0, Low: 0 }
    inWeek.forEach(v => {
      if (v.severity in counts) counts[v.severity]++
    })
    return { label, ...counts }
  })

  return (
    <div className="card p-5 lg:col-span-3">
      <div className="text-sm font-semibold text-ink/70 mb-4">
        Evolución semanal por severidad <span className="text-ink/30 font-normal">(últimas 8 semanas)</span>
      </div>
      <ResponsiveContainer width="100%" height={160}>
        <LineChart data={weekData} margin={{ top: 4, right: 16, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.05)" />
          <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#9ca3af' }} tickLine={false} axisLine={false} />
          <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#9ca3af' }} tickLine={false} axisLine={false} />
          <Tooltip content={<CustomTooltip />} />
          <Legend
            iconType="circle"
            iconSize={8}
            wrapperStyle={{ fontSize: 11, paddingTop: 8 }}
          />
          {(['Critical', 'High', 'Medium', 'Low'] as const).map(sev => (
            <Line
              key={sev}
              type="monotone"
              dataKey={sev}
              stroke={SEVERITY_COLOR[sev]}
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4, strokeWidth: 0 }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

// ─── Top CVEs ──────────────────────────────────────────────────────────────
function TopCves({ vulnerabilities }: { vulnerabilities: (Vuln & { cve_ids?: string[] | null }) [] }) {
  const cveCount: Record<string, number> = {}
  vulnerabilities.forEach(v => {
    (v.cve_ids ?? []).forEach(c => {
      cveCount[c] = (cveCount[c] ?? 0) + 1
    })
  })
  const topCves = Object.entries(cveCount)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([cve, count]) => ({ cve, count }))

  if (topCves.length === 0) return null

  return (
    <div className="card p-5">
      <div className="text-sm font-semibold text-ink/70 mb-4">Top CVEs mencionados</div>
      <div className="space-y-2">
        {topCves.map(({ cve, count }) => (
          <div key={cve} className="flex items-center justify-between gap-2">
            <a
              href={`https://nvd.nist.gov/vuln/detail/${cve}`}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-semibold text-blue-600 hover:underline truncate"
            >
              {cve}
            </a>
            <div className="flex items-center gap-2 shrink-0">
              <div className="h-1.5 rounded-full bg-blue-100 overflow-hidden" style={{ width: 60 }}>
                <div
                  className="h-full rounded-full bg-blue-500"
                  style={{ width: `${(count / (topCves[0]?.count || 1)) * 100}%` }}
                />
              </div>
              <span className="text-xs font-bold text-ink/70 w-4 text-right">{count}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── Componente principal ──────────────────────────────────────────────────
export default function DashboardCharts({ vulnerabilities }: { vulnerabilities: (Vuln & { cve_ids?: string[] | null })[] }) {
  // — Tendencia 30 días —
  const days = getLast30Days()
  const countByDay: Record<string, number> = {}
  days.forEach(d => { countByDay[d] = 0 })
  vulnerabilities.forEach(v => {
    if (!v.published_at) return
    const day = v.published_at.slice(0, 10)
    if (day in countByDay) countByDay[day]++
  })
  const trendData = days.map(d => ({ label: formatDayLabel(d), value: countByDay[d] }))

  // — Distribución por severidad —
  const countBySeverity: Record<string, number> = {}
  SEVERITY_ORDER.forEach(s => { countBySeverity[s] = 0 })
  vulnerabilities.forEach(v => {
    if (v.severity in countBySeverity) countBySeverity[v.severity]++
  })
  const severityData = SEVERITY_ORDER
    .map(s => ({ label: s, value: countBySeverity[s] }))
    .filter(s => s.value > 0)

  // — Top 5 fuentes —
  const countBySource: Record<string, number> = {}
  vulnerabilities.forEach(v => {
    countBySource[v.source] = (countBySource[v.source] ?? 0) + 1
  })
  const sourceData = Object.entries(countBySource)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([label, value]) => ({ label, value }))

  return (
    <div className="space-y-4 mb-6">

      {/* Fila 1: Tendencia + Severidad */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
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
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#9ca3af' }} tickLine={false} axisLine={false} interval={4} />
              <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#9ca3af' }} tickLine={false} axisLine={false} />
              <Tooltip content={<CustomTooltip />} />
              <Area type="monotone" dataKey="value" stroke="#1ac56e" strokeWidth={2}
                    fill="url(#areaGrad)" dot={false} activeDot={{ r: 4, strokeWidth: 0 }} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="card p-5">
          <div className="text-sm font-semibold text-ink/70 mb-4">Por severidad</div>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={severityData} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.05)" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#9ca3af' }} tickLine={false} axisLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#9ca3af' }} tickLine={false} axisLine={false} />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                {severityData.map(entry => (
                  <Cell key={entry.label} fill={SEVERITY_COLOR[entry.label] ?? '#6b7280'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Fila 2: Heatmap + SLA */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Heatmap vulnerabilities={vulnerabilities} />
        <SlaPanel vulnerabilities={vulnerabilities} />
      </div>

      {/* Fila 3: Evolución semanal */}
      <div className="grid grid-cols-1 gap-4">
        <WeeklyEvolution vulnerabilities={vulnerabilities} />
      </div>

      {/* Fila 4: Top fuentes + Top CVEs */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="card lg:col-span-2 p-5">
          <div className="text-sm font-semibold text-ink/70 mb-4">Top fuentes RSS</div>
          <ResponsiveContainer width="100%" height={140}>
            <BarChart data={sourceData} layout="vertical" margin={{ top: 0, right: 24, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.05)" horizontal={false} />
              <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10, fill: '#9ca3af' }} tickLine={false} axisLine={false} />
              <YAxis type="category" dataKey="label" tick={{ fontSize: 11, fill: '#374151', fontWeight: 500 }}
                     tickLine={false} axisLine={false} width={80} />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="value" fill="#1ac56e" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <TopCves vulnerabilities={vulnerabilities} />
      </div>

    </div>
  )
}
