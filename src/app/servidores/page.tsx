import { createClient } from '@supabase/supabase-js'
import ServersView from '@/components/ServersView'

async function getServers() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
  const { data, error } = await supabase
    .from('servers')
    .select('*')
    .order('last_seen', { ascending: false })

  if (error) {
    console.error('Error cargando servidores:', error)
    return []
  }
  return data ?? []
}

async function getVulnerabilities() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
  const { data } = await supabase
    .from('vulnerabilities')
    .select('id, title, severity, cvss_score, cve_ids, published_at, description')
    .order('published_at', { ascending: false })
    .limit(500)
  return data ?? []
}

export const revalidate = 60

export default async function ServidoresPage() {
  const [servers, vulns] = await Promise.all([getServers(), getVulnerabilities()])
  return <ServersView servers={servers} vulnerabilities={vulns} />
}
