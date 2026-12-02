-- Tabla principal de vulnerabilidades
CREATE TABLE IF NOT EXISTS vulnerabilities (
  id          BIGSERIAL PRIMARY KEY,
  guid        TEXT UNIQUE NOT NULL,          -- ID único del item RSS (evita duplicados)
  title       TEXT NOT NULL,
  description TEXT,
  link        TEXT,
  source      TEXT NOT NULL,                 -- Ubuntu, RedHat, NVD/NIST, etc.
  cve_ids     TEXT[],                        -- Array de CVE IDs extraídos
  cvss_score  NUMERIC(3,1),                  -- Score CVSS v3.x (ej: 9.8)
  cvss_vector TEXT,
  severity    TEXT,                          -- Critical / High / Medium / Low / Info
  published_at TIMESTAMPTZ,
  fetched_at  TIMESTAMPTZ DEFAULT NOW(),
  raw_summary TEXT
);

-- Índices para filtros rápidos
CREATE INDEX IF NOT EXISTS idx_vulns_source    ON vulnerabilities(source);
CREATE INDEX IF NOT EXISTS idx_vulns_severity  ON vulnerabilities(severity);
CREATE INDEX IF NOT EXISTS idx_vulns_published ON vulnerabilities(published_at DESC);
CREATE INDEX IF NOT EXISTS idx_vulns_cvss      ON vulnerabilities(cvss_score DESC);

-- Vista con severidad calculada a partir del CVSS
CREATE OR REPLACE VIEW v_vulnerabilities AS
SELECT *,
  CASE
    WHEN cvss_score >= 9.0 THEN 'Critical'
    WHEN cvss_score >= 7.0 THEN 'High'
    WHEN cvss_score >= 4.0 THEN 'Medium'
    WHEN cvss_score >= 0.1 THEN 'Low'
    ELSE 'Info'
  END AS severity_calculated
FROM vulnerabilities;
