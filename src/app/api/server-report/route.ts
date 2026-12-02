import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function POST(req: NextRequest) {
  const apiKey = req.headers.get('x-api-key')
  if (!apiKey || apiKey !== process.env.SERVER_REPORT_API_KEY) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const { hostname, ip_address, os_name, os_version, os_build, software, hotfixes } = body as {
    hostname: string
    ip_address: string
    os_name: string
    os_version: string
    os_build: string
    software: { name: string; version: string }[]
    hotfixes: string[]
  }

  if (!hostname) {
    return NextResponse.json({ error: 'hostname is required' }, { status: 400 })
  }

  const { error } = await supabase
    .from('servers')
    .upsert(
      {
        hostname,
        ip_address,
        os_name,
        os_version,
        os_build,
        software,
        hotfixes,
        last_seen: new Date().toISOString(),
      },
      { onConflict: 'hostname' }
    )

  if (error) {
    console.error('Supabase error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ ok: true, hostname })
}

export async function GET(req: NextRequest) {
  const apiKey = req.headers.get('x-api-key')
  if (!apiKey || apiKey !== process.env.SERVER_REPORT_API_KEY) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { data, error } = await supabase
    .from('servers')
    .select('*')
    .order('last_seen', { ascending: false })

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json(data)
}
