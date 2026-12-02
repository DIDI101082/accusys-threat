import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

// GET /api/vuln-status?vuln_id=123
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const vuln_id = searchParams.get('vuln_id')
  if (!vuln_id) return NextResponse.json({ error: 'vuln_id requerido' }, { status: 400 })

  const { data, error } = await supabase
    .from('vuln_status')
    .select('*')
    .eq('vuln_id', vuln_id)
    .maybeSingle()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data ?? { status: 'pendiente', note: '', assigned_to: '' })
}

// POST /api/vuln-status
export async function POST(request: Request) {
  const body = await request.json()
  const { vuln_id, status, note, assigned_to, updated_by } = body

  if (!vuln_id || !status) {
    return NextResponse.json({ error: 'vuln_id y status son requeridos' }, { status: 400 })
  }

  const { data, error } = await supabase
    .from('vuln_status')
    .upsert(
      { vuln_id, status, note, assigned_to, updated_by, updated_at: new Date().toISOString() },
      { onConflict: 'vuln_id' }
    )
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}
