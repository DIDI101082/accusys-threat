import { createClient } from '@supabase/supabase-js'
import StatCards from '@/components/StatCards'
import VulnTable from '@/components/VulnTable'

// Server Component — se ejecuta en el servidor
async function getVulnerabilities() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )

  const { data, error } = await supabase
    .from('vulnerabilities')
    .select('id, title, source, severity, cvss_score, cve_ids, published_at, link, description')
    .order('published_at', { ascending: false })
    .limit(500)

  if (error) {
    console.error('Error al cargar vulnerabilidades:', error)
    return []
  }

  return data ?? []
}

function getStats(vulns: Awaited<ReturnType<typeof getVulnerabilities>>) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  return {
    total: vulns.length,
    critical: vulns.filter(v => v.severity === 'Critical').length,
    high: vulns.filter(v => v.severity === 'High').length,
    medium: vulns.filter(v => v.severity === 'Medium').length,
    newToday: vulns.filter(v => {
      if (!v.published_at) return false
      return new Date(v.published_at) >= today
    }).length,
  }
}

export const revalidate = 3600 // revalidar cada hora

export default async function HomePage() {
  const vulns = await getVulnerabilities()
  const stats = getStats(vulns)

  const lastUpdated = vulns.length > 0
    ? new Date().toLocaleString('es-AR', {
        day: '2-digit', month: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit',
      })
    : null

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Threat Intelligence Dashboard</h1>
          <div style={{ fontSize: 12, color: 'var(--gray-400)', marginTop: 2 }}>
            Monitoreo automatizado de {vulns.length > 0 ? '10' : '—'} fuentes RSS de ciberseguridad
            {lastUpdated && ` · Actualizado: ${lastUpdated}`}
          </div>
        </div>
        <form action="/api/feeds" method="POST" style={{ display: 'inline' }}>
          <button
            type="submit"
            style={{
              background: 'var(--navy)', color: 'white',
              padding: '8px 16px', borderRadius: 8, fontSize: 13, fontWeight: 600,
            }}
          >
            ↻ Actualizar ahora
          </button>
        </form>
      </div>

      <div className="page-body">
        {vulns.length === 0 ? (
          <div style={{
            background: 'var(--white)', borderRadius: 12, padding: 40,
            textAlign: 'center', border: '1px solid var(--gray-200)',
          }}>
            <div style={{ fontSize: 48, marginBottom: 12 }}>📡</div>
            <div style={{ fontWeight: 700, fontSize: 16, color: 'var(--navy)', marginBottom: 8 }}>
              No hay vulnerabilidades cargadas aún
            </div>
            <div style={{ color: 'var(--gray-400)', fontSize: 13, marginBottom: 20 }}>
              La app se actualiza automáticamente cada 6 horas vía cron job en Vercel.
              <br />También podés hacer clic en "Actualizar ahora" para forzar la carga.
            </div>
          </div>
        ) : (
          <>
            <StatCards {...stats} />
            <VulnTable vulnerabilities={vulns} />
          </>
        )}
      </div>
    </>
  )
}
