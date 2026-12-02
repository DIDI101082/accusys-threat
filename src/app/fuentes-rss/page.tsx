import { createClient } from '@supabase/supabase-js'
import { FEEDS } from '@/lib/feeds'

export const revalidate = 3600

const SOURCE_COLORS: Record<string, string> = {
  Ubuntu:    '#E95420',
  RedHat:    '#CC0000',
  ZDI:       '#FF6600',
  'CERT-EU': '#003399',
  AWS:       '#FF9900',
  Fortinet:  '#EE3124',
  CVEFeed:   '#6B46C1',
  NVD:       '#1976D2',
  'NVD/NIST':'#1976D2',
  ESET:      '#1DACD6',
  MSRC:      '#00BCF2',
  Microsoft: '#00BCF2',
}

async function getStats() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )

  const { data } = await supabase
    .from('vulnerabilities')
    .select('source, published_at')

  if (!data) return {}

  const stats: Record<string, { total: number; last: string | null }> = {}
  for (const row of data) {
    if (!stats[row.source]) stats[row.source] = { total: 0, last: null }
    stats[row.source].total++
    if (!stats[row.source].last || (row.published_at && row.published_at > stats[row.source].last!)) {
      stats[row.source].last = row.published_at
    }
  }
  return stats
}

function formatDate(iso: string | null) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('es-AR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

export default async function FuentesRSSPage() {
  const stats = await getStats()

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Fuentes RSS</h1>
          <div style={{ fontSize: 12, color: 'var(--gray-400)', marginTop: 2 }}>
            {FEEDS.length} fuentes activas de ciberseguridad
          </div>
        </div>
      </div>

      <div className="page-body">
        <div style={{ display: 'grid', gap: 12 }}>
          {FEEDS.map(feed => {
            const s = stats[feed.source] ?? { total: 0, last: null }
            const color = SOURCE_COLORS[feed.source] ?? 'var(--navy)'
            return (
              <div key={feed.source} style={{
                background: 'var(--white)', borderRadius: 12,
                border: '1px solid var(--gray-200)',
                padding: '16px 20px',
                display: 'flex', alignItems: 'center', gap: 16,
              }}>
                {/* Indicador color */}
                <div style={{
                  width: 44, height: 44, borderRadius: 10,
                  background: color + '18',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  flexShrink: 0,
                }}>
                  <div style={{ width: 14, height: 14, borderRadius: '50%', background: color }} />
                </div>

                {/* Info */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 15, color: 'var(--navy)', marginBottom: 2 }}>
                    {feed.source}
                  </div>
                  <div style={{
                    fontSize: 12, color: 'var(--gray-400)',
                    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                  }}>
                    {feed.url}
                  </div>
                </div>

                {/* Stats */}
                <div style={{ display: 'flex', gap: 24, flexShrink: 0, textAlign: 'right' }}>
                  <div>
                    <div style={{ fontSize: 20, fontWeight: 800, color }}>{s.total}</div>
                    <div style={{ fontSize: 10, color: 'var(--gray-400)', fontWeight: 500 }}>REGISTROS</div>
                  </div>
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--gray-600)' }}>
                      {formatDate(s.last)}
                    </div>
                    <div style={{ fontSize: 10, color: 'var(--gray-400)', fontWeight: 500 }}>ÚLTIMA ENTRADA</div>
                  </div>
                </div>

                {/* Link */}
                <a
                  href={feed.url}
                  target="_blank"
                  rel="noreferrer"
                  style={{
                    padding: '6px 14px', borderRadius: 7, fontSize: 12, fontWeight: 600,
                    border: `1px solid ${color}`, color,
                    flexShrink: 0, whiteSpace: 'nowrap',
                  }}
                >
                  Ver RSS →
                </a>
              </div>
            )
          })}
        </div>
      </div>
    </>
  )
}
