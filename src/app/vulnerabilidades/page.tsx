import { createClient } from '@supabase/supabase-js'
import VulnTable from '@/components/VulnTable'

export const revalidate = 3600

async function getVulnerabilities() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
  const { data } = await supabase
    .from('vulnerabilities')
    .select('id, title, source, severity, cvss_score, cve_ids, published_at, link, description')
    .order('published_at', { ascending: false })
    .limit(1000)
  return data ?? []
}

export default async function VulnerabilidadesPage() {
  const vulns = await getVulnerabilities()

  const counts = {
    critical: vulns.filter(v => v.severity === 'Critical').length,
    high:     vulns.filter(v => v.severity === 'High').length,
    medium:   vulns.filter(v => v.severity === 'Medium').length,
    low:      vulns.filter(v => v.severity === 'Low').length,
  }

  const severityCards = [
    { label: 'Críticas', value: counts.critical, color: 'text-red-600',    bg: 'bg-red-50',    ring: 'ring-red-200',    bar: 'bg-red-500' },
    { label: 'Altas',   value: counts.high,     color: 'text-orange-600', bg: 'bg-orange-50', ring: 'ring-orange-200', bar: 'bg-orange-500' },
    { label: 'Medias',  value: counts.medium,   color: 'text-yellow-600', bg: 'bg-yellow-50', ring: 'ring-yellow-200', bar: 'bg-yellow-500' },
    { label: 'Bajas',   value: counts.low,      color: 'text-green-700',  bg: 'bg-green-50',  ring: 'ring-green-200',  bar: 'bg-green-500' },
  ]

  return (
    <>
      {/* Page header */}
      <div className="bg-surface border-b border-line/[0.07] px-6 py-4">
        <h1 className="text-lg font-display font-bold text-[#0d1b4b]">Vulnerabilidades</h1>
        <p className="text-xs text-ink/40 mt-0.5">
          Listado completo · {vulns.length.toLocaleString()} registros
        </p>
      </div>

      {/* Page body */}
      <div className="p-6 flex-1">
        {/* Resumen rápido */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          {severityCards.map(c => (
            <div key={c.label} className={`card ${c.bg} ring-1 ${c.ring} flex items-center gap-3 px-4 py-3`}>
              <div className={`w-1.5 h-9 rounded-full shrink-0 ${c.bar}`} />
              <div>
                <div className={`text-2xl font-display font-extrabold ${c.color}`}>
                  {c.value}
                </div>
                <div className="text-[11px] text-ink/40 font-medium">{c.label}</div>
              </div>
            </div>
          ))}
        </div>

        <VulnTable vulnerabilities={vulns} />
      </div>
    </>
  )
}
