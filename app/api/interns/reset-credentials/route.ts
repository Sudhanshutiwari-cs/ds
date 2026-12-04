import { NextRequest, NextResponse } from 'next/server'
import {
  resetInternCredentialsForApplication,
  verifyAdminJwtFromRequest,
} from '@/lib/server-crm-db'

export async function POST(request: NextRequest) {
  try {
    const auth = await verifyAdminJwtFromRequest(request)
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status })
    }

    const body = await request.json()
    const applicationId = body?.applicationId ? String(body.applicationId) : ''
    if (!applicationId) {
      return NextResponse.json({ error: 'applicationId is required.' }, { status: 400 })
    }

    const portalOrigin =
      process.env.NEXT_PUBLIC_SITE_URL || request.nextUrl.origin || 'http://localhost:3000'

    const result = await resetInternCredentialsForApplication({
      applicationId,
      portalOrigin,
    })

    return NextResponse.json({ success: true, ...result })
  } catch (err: any) {
    console.error('POST /api/interns/reset-credentials failed:', err)
    return NextResponse.json(
      { error: err?.message || 'Failed to reset intern credentials.' },
      { status: 400 }
    )
  }
}
