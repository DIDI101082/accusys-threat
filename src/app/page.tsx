import { createClient } from '@supabase/supabase-js'
import VulnTable from '@/components/VulnTable'
import StatCards from '@/components/StatCards'
import DashboardCharts from '@/components/DashboardCharts'
import RefreshButton from '@/components/RefreshButton'

export const revalidate = 60

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

export default async function Home() {
  const [{ data: vulns }, { data: servers }] = await Promise.all([
    supabase
      .from('vulnerabilities')
      .select('*, vuln_status(*)')
      .order('published_at', { ascending: false })
      .limit(500),
    supabase
      .from('servers')
      .select('id, hostname, ip, os_name, os_version, software, last_seen')
      .order('last_seen', { ascending: false }),
  ])

  const vulnerabilities = vulns ?? []
  const serverList = servers ?? []

  const stats = {
    total: vulnerabilities.length,
    critical: vulnerabilities.filter(v => v.severity === 'Critical').length,
    high: vulnerabilities.filter(v => v.severity === 'High').length,
    medium: vulnerabilities.filter(v => v.severity === 'Medium').length,
    low: vulnerabilities.filter(v => v.severity === 'Low').length,
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Threat Intelligence</h1>
          <div style={{ fontSize: 12, color: 'var(--gray-400)', marginTop: 2 }}>
            {vulnerabilities.length} vulnerabilidades · {serverList.length} servidores monitoreados
          </div>
        </div>
        <RefreshButton />
      </div>

      <div className="page-body">
        <StatCards stats={stats} />
        <DashboardCharts vulnerabilities={vulnerabilities} />
        <VulnTable vulnerabilities={vulnerabilities} servers={serverList} />
      </div>
    </>
  )
}
