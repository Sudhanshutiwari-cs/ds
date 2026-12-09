import { NextRequest, NextResponse } from 'next/server'
import {
  getInternDossier,
  updateInternRecord,
  verifyAdminJwtFromRequest,
} from '@/lib/server-crm-db'

const ALLOWED_DIRECTORY_ROLES = ['super_admin', 'manager', 'batch_leader', 'team_leader']

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ userId: string }> }
) {
  try {
    const auth = await verifyAdminJwtFromRequest(request, ALLOWED_DIRECTORY_ROLES)
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status })
    }

    const { userId } = await context.params
    if (!userId) {
      return NextResponse.json({ error: 'Intern userId is required.' }, { status: 400 })
    }

    const dossier = await getInternDossier(userId, auth.accessToken)
    return NextResponse.json({ success: true, dossier })
  } catch (err: any) {
    console.error('GET /api/interns/[userId] failed:', err)
    return NextResponse.json(
      { error: err?.message || 'Failed to load intern details.' },
      { status: 400 }
    )
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ userId: string }> }
) {
  try {
    const auth = await verifyAdminJwtFromRequest(request, ['super_admin', 'manager', 'batch_leader'])
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status })
    }

    const { userId } = await context.params
    if (!userId) {
      return NextResponse.json({ error: 'Intern userId is required.' }, { status: 400 })
    }

    const body = await request.json()
    const updated = await updateInternRecord({
      userId,
      fullName: body?.fullName,
      phone: body?.phone,
      programId: body?.programId ?? null,
      batchId: body?.batchId ?? null,
      teamId: body?.teamId ?? null,
      status: body?.status,
      accessToken: auth.accessToken,
    })

    return NextResponse.json({ success: true, updated })
  } catch (err: any) {
    console.error('PATCH /api/interns/[userId] failed:', err)
    return NextResponse.json(
      { error: err?.message || 'Failed to update intern profile.' },
      { status: 400 }
    )
  }
}
