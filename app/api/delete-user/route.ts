import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function POST(request: Request) {
  const { targetUserId, requesterId } = await request.json()

  if (!targetUserId || !requesterId) {
    return NextResponse.json({ error: 'Missing user IDs' }, { status: 400 })
  }

  // Verify the person requesting the deletion is actually a Global Admin
  const { data: requester } = await supabaseAdmin
    .from('profiles')
    .select('is_admin')
    .eq('id', requesterId)
    .single()

  if (!requester?.is_admin) {
    return NextResponse.json({ error: 'Unauthorized: Admins only' }, { status: 403 })
  }

  // Delete from auth.users (automatically cascades to profiles & team_members!)
  const { error } = await supabaseAdmin.auth.admin.deleteUser(targetUserId)

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 })
  }

  return NextResponse.json({ success: true })
}
