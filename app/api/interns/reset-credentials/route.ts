import { NextRequest, NextResponse } from 'next/server'
import {
  resetInternCredentialsForApplication,
  verifyAdminJwtFromRequest,
} from '@/lib/server-crm-db'
import { getPublicSiteUrl } from '@/lib/site-url'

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

    const portalOrigin = getPublicSiteUrl(request.nextUrl.origin)

    const result = await resetInternCredentialsForApplication({
      applicationId,
      portalOrigin,
      accessToken: auth.accessToken,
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
