import { createClient } from '@supabase/supabase-js'
import StatCards from '@/components/StatCards'
import VulnTable from '@/components/VulnTable'
import RefreshButton from '@/components/RefreshButton'

async function getVulnerabilities() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
  const { data } = await supabase
    .from('vulnerabilities')
    .select('id, title, source, severity, cvss_score, cve_ids, published_at, link, description')
    .order('published_at', { ascending: false })
    .limit(500)
  return data ?? []
}

function getStats(vulns: Awaited<ReturnType<typeof getVulnerabilities>>) {
  const today = new Date(); today.setHours(0, 0, 0, 0)
  return {
    total:    vulns.length,
    critical: vulns.filter(v => v.severity === 'Critical').length,
    high:     vulns.filter(v => v.severity === 'High').length,
    medium:   vulns.filter(v => v.severity === 'Medium').length,
    newToday: vulns.filter(v => v.published_at && new Date(v.published_at) >= today).length,
  }
}

export const revalidate = 3600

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
      {/* Page header */}
      <div className="bg-surface border-b border-line/[0.07] px-6 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-display font-bold text-[#0d1b4b]">
            Threat Intelligence Dashboard
          </h1>
          <p className="text-xs text-ink/40 mt-0.5">
            Monitoreo automatizado de {vulns.length > 0 ? '10' : '—'} fuentes RSS de ciberseguridad
            {lastUpdated && ` · Actualizado: ${lastUpdated}`}
          </p>
        </div>
        <RefreshButton />
      </div>

      {/* Page body */}
      <div className="p-6 flex-1">
        {vulns.length === 0 ? (
          <div className="card p-10 text-center">
            <div className="text-5xl mb-3">📡</div>
            <div className="font-display font-bold text-base text-[#0d1b4b] mb-2">
              No hay vulnerabilidades cargadas aún
            </div>
            <p className="text-ink/40 text-sm mb-5 max-w-sm mx-auto">
              La app se actualiza automáticamente cada 6 horas vía cron job en Vercel.
              También podés hacer clic en "Actualizar ahora" para forzar la carga.
            </p>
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
