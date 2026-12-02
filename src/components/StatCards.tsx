interface StatCardsProps {
  total: number
  critical: number
  high: number
  medium: number
  newToday: number
}

export default function StatCards({ total, critical, high, medium, newToday }: StatCardsProps) {
  const cards = [
    { label: 'Total', value: total, color: 'var(--navy)', bg: '#f0f2f8' },
    { label: 'Críticas', value: critical, color: 'var(--critical)', bg: '#fff5f5' },
    { label: 'Altas', value: high, color: 'var(--high)', bg: '#fffaf0' },
    { label: 'Medias', value: medium, color: 'var(--medium)', bg: '#fffff0' },
    { label: 'Hoy', value: newToday, color: 'var(--green-dark)', bg: '#f0fff4' },
  ]

  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
      gap: 12,
      marginBottom: 24,
    }}>
      {cards.map(card => (
        <div key={card.label} style={{
          background: card.bg,
          borderRadius: 12,
          padding: '16px 20px',
          border: `1px solid ${card.color}22`,
        }}>
          <div style={{ fontSize: 11, color: 'var(--gray-600)', fontWeight: 500, marginBottom: 4 }}>
            {card.label}
          </div>
          <div style={{ fontSize: 28, fontWeight: 800, color: card.color, lineHeight: 1 }}>
            {card.value.toLocaleString()}
          </div>
        </div>
      ))}
    </div>
  )
}
