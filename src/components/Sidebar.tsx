'use client'

import { useState } from 'react'

const NAV_ITEMS = [
  { label: 'Dashboard', href: '/', icon: '◉' },
  { label: 'Vulnerabilidades', href: '/vulnerabilities', icon: '⚠' },
  { label: 'Fuentes RSS', href: '/sources', icon: '📡' },
]

const SOURCE_COLORS: Record<string, string> = {
  Ubuntu:    '#E95420',
  RedHat:    '#CC0000',
  ZDI:       '#FF6600',
  'CERT-EU': '#003399',
  AWS:       '#FF9900',
  Fortinet:  '#EE3124',
  CVEFeed:   '#6B46C1',
  NVD:       '#1976D2',
  ESET:      '#1DACD6',
  MSRC:      '#00BCF2',
}

export default function Sidebar() {
  const [active, setActive] = useState('/')

  return (
    <aside style={{
      width: 'var(--sidebar-width)',
      background: 'var(--navy)',
      color: 'white',
      display: 'flex',
      flexDirection: 'column',
      flexShrink: 0,
      overflowY: 'auto',
    }}>
      {/* Logo */}
      <div style={{
        padding: '20px 16px 16px',
        borderBottom: '1px solid rgba(255,255,255,0.1)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 32, height: 32,
            background: 'var(--green)',
            borderRadius: 8,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontWeight: 900, fontSize: 18, color: 'var(--navy)',
          }}>A</div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 13, lineHeight: 1.2 }}>Accusys</div>
            <div style={{ fontSize: 10, opacity: 0.6, lineHeight: 1.2 }}>Threat Intel</div>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav style={{ padding: '12px 8px', flex: 1 }}>
        <div style={{ fontSize: 10, fontWeight: 600, opacity: 0.4, padding: '4px 8px 8px', textTransform: 'uppercase', letterSpacing: 1 }}>
          Menú
        </div>
        {NAV_ITEMS.map(item => (
          <a
            key={item.href}
            href={item.href}
            onClick={() => setActive(item.href)}
            style={{
              display: 'flex', alignItems: 'center', gap: 10,
              padding: '8px 10px', borderRadius: 8,
              marginBottom: 2,
              background: active === item.href ? 'rgba(26,197,110,0.15)' : 'transparent',
              color: active === item.href ? 'var(--green)' : 'rgba(255,255,255,0.75)',
              fontWeight: active === item.href ? 600 : 400,
              fontSize: 13,
              transition: 'all 0.15s',
            }}
          >
            <span style={{ fontSize: 14 }}>{item.icon}</span>
            {item.label}
          </a>
        ))}
      </nav>

      {/* Fuentes */}
      <div style={{
        padding: '12px 8px',
        borderTop: '1px solid rgba(255,255,255,0.1)',
      }}>
        <div style={{ fontSize: 10, fontWeight: 600, opacity: 0.4, padding: '4px 8px 8px', textTransform: 'uppercase', letterSpacing: 1 }}>
          Fuentes
        </div>
        {Object.entries(SOURCE_COLORS).map(([src, color]) => (
          <div key={src} style={{
            display: 'flex', alignItems: 'center', gap: 8,
            padding: '5px 10px', fontSize: 11, opacity: 0.7,
          }}>
            <span style={{
              width: 8, height: 8, borderRadius: '50%',
              background: color, flexShrink: 0,
            }} />
            {src}
          </div>
        ))}
      </div>

      {/* Footer */}
      <div style={{
        padding: '12px 16px',
        borderTop: '1px solid rgba(255,255,255,0.1)',
        fontSize: 10, opacity: 0.4,
        textAlign: 'center',
      }}>
        Accusys Technology © {new Date().getFullYear()}
      </div>
    </aside>
  )
}
