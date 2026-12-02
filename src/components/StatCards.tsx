interface StatCardsProps {
  total: number
  critical: number
  high: number
  medium: number
  newToday: number
}

const cards = (p: StatCardsProps) => [
  { label: 'Total',    value: p.total,    color: 'text-[#0d1b4b]',   bg: 'bg-[#0d1b4b]/5',  ring: 'ring-[#0d1b4b]/10' },
  { label: 'Críticas', value: p.critical, color: 'text-red-600',      bg: 'bg-red-50',         ring: 'ring-red-200' },
  { label: 'Altas',   value: p.high,     color: 'text-orange-600',   bg: 'bg-orange-50',      ring: 'ring-orange-200' },
  { label: 'Medias',  value: p.medium,   color: 'text-yellow-600',   bg: 'bg-yellow-50',      ring: 'ring-yellow-200' },
  { label: 'Hoy',     value: p.newToday, color: 'text-[#1ac56e]',    bg: 'bg-green-50',       ring: 'ring-green-200' },
]

export default function StatCards(props: StatCardsProps) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-6">
      {cards(props).map(c => (
        <div key={c.label} className={`card ${c.bg} ring-1 ${c.ring} px-5 py-4`}>
          <div className="text-[11px] font-medium text-ink/50 mb-1">{c.label}</div>
          <div className={`text-3xl font-display font-extrabold ${c.color} leading-none`}>
            {c.value.toLocaleString()}
          </div>
        </div>
      ))}
    </div>
  )
}
