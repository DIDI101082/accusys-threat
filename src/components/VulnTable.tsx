'use client'

import { useState } from 'react'

interface Vuln {
  id: number
  title: string
  source: string
  severity: string
  cvss_score: number | null
  cve_ids: string[]
  published_at: string | null
  link: string
  description: string
}

interface VulnTableProps {
  vulnerabilities: Vuln[]
}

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

function SeverityBadge({ severity }: { severity: string }) {
  const cls = `badge badge-${severity.toLowerCase()}`
  return <span className={cls}>{severity}</span>
}

function formatDate(iso: string | null) {
  if (!iso) return '—'
  const d = new Date(iso)
  return d.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

export default function VulnTable({ vulnerabilities }: VulnTableProps) {
  const [selected, setSelected] = useState<Vuln | null>(null)
  const [filterSeverity, setFilterSeverity] = useState('')
  const [filterSource, setFilterSource] = useState('')
  const [search, setSearch] = useState('')

  const filtered = vulnerabilities.filter(v => {
    if (filterSeverity && v.severity !== filterSeverity) return false
    if (filterSource && v.source !== filterSource) return false
    if (search && !v.title.toLowerCase().includes(search.toLowerCase()) &&
        !v.cve_ids.some(c => c.toLowerCase().includes(search.toLowerCase()))) return false
    return true
  })

  const sources = Array.from(new Set(vulnerabilities.map(v => v.source))).sort()

  return (
    <>
      {/* Filtros */}
      <div style={{
        display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap',
      }}>
        <input
          type="text"
          placeholder="Buscar por título o CVE..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={{
            flex: 1, minWidth: 200,
            border: '1px solid var(--gray-200)', borderRadius: 8,
            padding: '7px 12px', fontSize: 13,
            outline: 'none', background: 'var(--white)',
          }}
        />
        <select
          value={filterSeverity}
          onChange={e => setFilterSeverity(e.target.value)}
          style={{
            border: '1px solid var(--gray-200)', borderRadius: 8,
            padding: '7px 12px', fontSize: 13,
            outline: 'none', background: 'var(--white)', color: 'var(--gray-800)',
          }}
        >
          <option value="">Todas las severidades</option>
          <option value="Critical">Critical</option>
          <option value="High">High</option>
          <option value="Medium">Medium</option>
          <option value="Low">Low</option>
          <option value="Info">Info</option>
        </select>
        <select
          value={filterSource}
          onChange={e => setFilterSource(e.target.value)}
          style={{
            border: '1px solid var(--gray-200)', borderRadius: 8,
            padding: '7px 12px', fontSize: 13,
            outline: 'none', background: 'var(--white)', color: 'var(--gray-800)',
          }}
        >
          <option value="">Todas las fuentes</option>
          {sources.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {/* Tabla */}
      <div style={{
        background: 'var(--white)', borderRadius: 12,
        border: '1px solid var(--gray-200)', overflow: 'hidden',
      }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ background: 'var(--gray-50)', borderBottom: '1px solid var(--gray-200)' }}>
              {['Severidad', 'CVSS', 'Título', 'CVE', 'Fuente', 'Fecha'].map(h => (
                <th key={h} style={{
                  padding: '10px 14px', textAlign: 'left',
                  fontSize: 11, fontWeight: 600, color: 'var(--gray-600)',
                  textTransform: 'uppercase', letterSpacing: 0.5,
                  whiteSpace: 'nowrap',
                }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ padding: 40, textAlign: 'center', color: 'var(--gray-400)' }}>
                  No se encontraron vulnerabilidades
                </td>
              </tr>
            ) : filtered.map((v, i) => (
              <tr
                key={v.id}
                onClick={() => setSelected(v)}
                style={{
                  borderBottom: i < filtered.length - 1 ? '1px solid var(--gray-100)' : 'none',
                  cursor: 'pointer',
                  transition: 'background 0.1s',
                }}
                onMouseEnter={e => (e.currentTarget.style.background = 'var(--gray-50)')}
                onMouseLeave={e => (e.currentTarget.style.background = '')}
              >
                <td style={{ padding: '10px 14px' }}>
                  <SeverityBadge severity={v.severity} />
                </td>
                <td style={{ padding: '10px 14px', fontWeight: 700,
                  color: v.cvss_score
                    ? (v.cvss_score >= 9 ? 'var(--critical)' : v.cvss_score >= 7 ? 'var(--high)' : 'var(--medium)')
                    : 'var(--gray-400)',
                }}>
                  {v.cvss_score?.toFixed(1) ?? '—'}
                </td>
                <td style={{ padding: '10px 14px', maxWidth: 350 }}>
                  <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 13 }}>
                    {v.title}
                  </div>
                </td>
                <td style={{ padding: '10px 14px' }}>
                  {v.cve_ids.slice(0, 2).map(c => (
                    <span key={c} style={{
                      fontSize: 10, background: '#ebf8ff', color: '#2b6cb0',
                      border: '1px solid #bee3f8', borderRadius: 4,
                      padding: '1px 5px', marginRight: 3,
                    }}>{c}</span>
                  ))}
                  {v.cve_ids.length > 2 && (
                    <span style={{ fontSize: 10, color: 'var(--gray-400)' }}>+{v.cve_ids.length - 2}</span>
                  )}
                </td>
                <td style={{ padding: '10px 14px' }}>
                  <span style={{
                    fontSize: 11, fontWeight: 600,
                    color: SOURCE_COLORS[v.source] ?? 'var(--gray-600)',
                  }}>
                    {v.source}
                  </span>
                </td>
                <td style={{ padding: '10px 14px', fontSize: 12, color: 'var(--gray-400)', whiteSpace: 'nowrap' }}>
                  {formatDate(v.published_at)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div style={{
          padding: '10px 14px', borderTop: '1px solid var(--gray-100)',
          fontSize: 12, color: 'var(--gray-400)', background: 'var(--gray-50)',
        }}>
          Mostrando {filtered.length} de {vulnerabilities.length} vulnerabilidades
        </div>
      </div>

      {/* Modal detalle */}
      {selected && (
        <div
          onClick={() => setSelected(null)}
          style={{
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            zIndex: 1000, padding: 20,
          }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{
              background: 'var(--white)', borderRadius: 16,
              width: '100%', maxWidth: 640, maxHeight: '80vh',
              overflow: 'hidden', display: 'flex', flexDirection: 'column',
            }}
          >
            {/* Modal header */}
            <div style={{
              background: 'var(--navy)', padding: '16px 20px',
              display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12,
            }}>
              <div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6 }}>
                  <SeverityBadge severity={selected.severity} />
                  {selected.cvss_score != null && (
                    <span style={{
                      background: 'rgba(255,255,255,0.15)', color: 'white',
                      fontSize: 12, fontWeight: 700, padding: '1px 8px', borderRadius: 6,
                    }}>
                      CVSS {selected.cvss_score.toFixed(1)}
                    </span>
                  )}
                  <span style={{
                    fontSize: 11, fontWeight: 600,
                    color: SOURCE_COLORS[selected.source] ?? 'rgba(255,255,255,0.7)',
                    background: 'rgba(255,255,255,0.1)',
                    padding: '1px 8px', borderRadius: 6,
                  }}>
                    {selected.source}
                  </span>
                </div>
                <div style={{ color: 'white', fontWeight: 600, fontSize: 15, lineHeight: 1.3 }}>
                  {selected.title}
                </div>
              </div>
              <button
                onClick={() => setSelected(null)}
                style={{ color: 'rgba(255,255,255,0.6)', fontSize: 20, lineHeight: 1, flexShrink: 0 }}
              >×</button>
            </div>

            {/* Modal body */}
            <div style={{ padding: 20, overflowY: 'auto' }}>
              {selected.cve_ids.length > 0 && (
                <div style={{ marginBottom: 16 }}>
                  <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--gray-600)', marginBottom: 6, textTransform: 'uppercase' }}>
                    CVEs identificados
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {selected.cve_ids.map(c => (
                      <a
                        key={c}
                        href={`https://nvd.nist.gov/vuln/detail/${c}`}
                        target="_blank"
                        rel="noreferrer"
                        style={{
                          fontSize: 12, background: '#ebf8ff', color: '#2b6cb0',
                          border: '1px solid #bee3f8', borderRadius: 6,
                          padding: '3px 10px', fontWeight: 600,
                        }}
                      >{c}</a>
                    ))}
                  </div>
                </div>
              )}

              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--gray-600)', marginBottom: 6, textTransform: 'uppercase' }}>
                  Descripción
                </div>
                <p style={{ fontSize: 13, lineHeight: 1.6, color: 'var(--gray-800)' }}>
                  {selected.description || 'Sin descripción disponible.'}
                </p>
              </div>

              <div style={{ display: 'flex', gap: 12, fontSize: 12, color: 'var(--gray-400)' }}>
                <span>📅 {formatDate(selected.published_at)}</span>
              </div>
            </div>

            {/* Modal footer */}
            <div style={{
              padding: '12px 20px', borderTop: '1px solid var(--gray-100)',
              display: 'flex', justifyContent: 'flex-end', gap: 10,
            }}>
              <button
                onClick={() => setSelected(null)}
                style={{
                  padding: '8px 16px', borderRadius: 8, fontSize: 13,
                  border: '1px solid var(--gray-200)', color: 'var(--gray-600)',
                }}
              >Cerrar</button>
              <a
                href={selected.link}
                target="_blank"
                rel="noreferrer"
                style={{
                  padding: '8px 16px', borderRadius: 8, fontSize: 13, fontWeight: 600,
                  background: 'var(--navy)', color: 'white', display: 'inline-block',
                }}
              >Ver fuente →</a>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
