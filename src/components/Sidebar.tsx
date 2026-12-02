'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const NAV_ITEMS = [
  { label: 'Dashboard',       href: '/',                icon: '◉' },
  { label: 'Vulnerabilidades', href: '/vulnerabilidades', icon: '⚠' },
  { label: 'Fuentes RSS',     href: '/fuentes-rss',     icon: '📡' },
]

const SOURCE_COLORS: Record<string, string> = {
  Ubuntu:    '#E95420',
  RedHat:    '#CC0000',
  'NVD/NIST':'#1976D2',
  Microsoft: '#00BCF2',
  Fortinet:  '#EE3124',
  AWS:       '#FF9900',
  ESET:      '#1DACD6',
  'CERT-EU': '#003399',
  ZDI:       '#FF6600',
  CVEFeed:   '#6B46C1',
}

export default function Sidebar() {
  const pathname = usePathname()
  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname.startsWith(href)

  return (
    <aside className="w-[220px] shrink-0 flex flex-col overflow-y-auto bg-[#0d1b4b] text-white">
      {/* Logo */}
      <div className="px-4 py-5 border-b border-white/10">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#1ac56e] flex items-center justify-center
                          font-display font-black text-lg text-[#0d1b4b] leading-none">
            A
          </div>
          <div>
            <div className="font-display font-bold text-sm leading-tight">Accusys</div>
            <div className="text-[10px] opacity-50 leading-tight">Threat Intel</div>
          </div>
        </Link>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-2 py-3">
        <div className="text-[10px] font-semibold uppercase tracking-widest opacity-40 px-2 pb-2">
          Menú
        </div>
        {NAV_ITEMS.map(item => {
          const active = isActive(item.href)
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg mb-0.5 text-[13px] font-medium transition-all ${
                active
                  ? 'bg-[#1ac56e]/15 text-[#1ac56e] font-semibold'
                  : 'text-white/70 hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <span className="text-sm">{item.icon}</span>
              {item.label}
            </Link>
          )
        })}
      </nav>

      {/* Fuentes */}
      <div className="px-2 py-3 border-t border-white/10">
        <div className="text-[10px] font-semibold uppercase tracking-widest opacity-40 px-2 pb-2">
          Fuentes
        </div>
        {Object.entries(SOURCE_COLORS).map(([src, color]) => (
          <div key={src} className="flex items-center gap-2 px-2.5 py-1 text-[11px] opacity-60">
            <span className="w-2 h-2 rounded-full shrink-0" style={{ background: color }} />
            {src}
          </div>
        ))}
      </div>

      {/* Footer */}
      <div className="px-4 py-3 border-t border-white/10 text-[10px] opacity-30 text-center">
        Accusys Technology © {new Date().getFullYear()}
      </div>
    </aside>
  )
}
