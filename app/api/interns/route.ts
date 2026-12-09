import { NextRequest, NextResponse } from 'next/server'
import { listInternsOverview, verifyAdminJwtFromRequest } from '@/lib/server-crm-db'

const ALLOWED_DIRECTORY_ROLES = ['super_admin', 'manager', 'batch_leader', 'team_leader']

export async function GET(request: NextRequest) {
  try {
    const auth = await verifyAdminJwtFromRequest(request, ALLOWED_DIRECTORY_ROLES)
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status })
    }

    const interns = await listInternsOverview(auth.accessToken)
    return NextResponse.json({ success: true, interns })
  } catch (err: any) {
    console.error('GET /api/interns failed:', err)
    return NextResponse.json(
      { error: err?.message || 'Failed to load intern directory.' },
      { status: 500 }
    )
  }
}
