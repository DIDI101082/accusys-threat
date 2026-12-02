import { createClient } from '@supabase/supabase-js'
import VulnTable from '@/components/VulnTable'

export const revalidate = 3600

async function getVulnerabilities() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )

  const { data, error } = await supabase
    .from('vulnerabilities')
    .select('id, title, source, severity, cvss_score, cve_ids, published_at, link, description, vuln_status(*)')
    .order('published_at', { ascending: false })
    .limit(1000)

  if (error) {
    console.error('Error:', error)
    return []
  }
  return data ?? []
}

export default async function VulnerabilidadesPage() {
  const vulns = await getVulnerabilities()

  const critical = vulns.filter(v => v.severity === 'Critical').length
  const high = vulns.filter(v => v.severity === 'High').length
  const medium = vulns.filter(v => v.severity === 'Medium').length
  const low = vulns.filter(v => v.severity === 'Low').length

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Vulnerabilidades</h1>
          <div style={{ fontSize: 12, color: 'var(--gray-400)', marginTop: 2 }}>
            Listado completo · {vulns.length} registros
          </div>
        </div>
      </div>

      <div className="page-body">
        {/* Resumen rápido */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: 12,
          marginBottom: 20,
        }}>
          {[
            { label: 'Críticas', value: critical, color: 'var(--critical)' },
            { label: 'Altas', value: high, color: 'var(--high)' },
            { label: 'Medias', value: medium, color: 'var(--medium)' },
            { label: 'Bajas', value: low, color: 'var(--accent)' },
          ].map(({ label, value, color }) => (
            <div key={label} style={{
              background: 'var(--white)', borderRadius: 10,
              border: '1px solid var(--gray-200)', padding: '14px 16px',
              display: 'flex', alignItems: 'center', gap: 12,
            }}>
              <div style={{
                width: 10, height: 36, borderRadius: 4,
                background: color, flexShrink: 0,
              }} />
              <div>
                <div style={{ fontSize: 22, fontWeight: 800, color }}>{value}</div>
                <div style={{ fontSize: 11, color: 'var(--gray-400)', fontWeight: 500 }}>{label}</div>
              </div>
            </div>
          ))}
        </div>

        <VulnTable vulnerabilities={vulns} />
      </div>
    </>
  )
}
