import { createClient } from '@supabase/supabase-js'
import FuentesClient from './FuentesClient'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
)

export const revalidate = 0

export default async function FuentesPage() {
  const { data: feeds } = await supabase
    .from('feeds')
    .select('*')
    .order('created_at', { ascending: true })

  // Stats: contar vulnerabilidades por fuente
  const { data: vulns } = await supabase
    .from('vulnerabilities')
    .select('source, published_date')
    .order('published_date', { ascending: false })

  const stats: Record<string, { total: number; last: string | null }> = {}
  for (const v of vulns ?? []) {
    if (!stats[v.source]) stats[v.source] = { total: 0, last: null }
    stats[v.source].total++
    if (!stats[v.source].last) stats[v.source].last = v.published_date
  }

  return (
    <div className="flex flex-col h-full">
      <FuentesClient feeds={feeds ?? []} stats={stats} />
    </div>
  )
}
