import { NextRequest, NextResponse } from 'next/server'
import { hireInternDirectly, verifyAdminJwtFromRequest } from '@/lib/server-crm-db'
import { getPublicSiteUrl } from '@/lib/site-url'

export async function POST(request: NextRequest) {
  try {
    const auth = await verifyAdminJwtFromRequest(request, ['super_admin', 'manager'])
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status })
    }

    const body = await request.json()
    const fullName = body?.fullName ? String(body.fullName).trim() : ''
    const phone = body?.phone ? String(body.phone).trim() : ''
    if (!fullName || !phone) {
      return NextResponse.json(
        { error: 'Full name and WhatsApp / mobile number are required.' },
        { status: 400 }
      )
    }

    const monthlyStipend =
      body?.monthlyStipend !== undefined && body?.monthlyStipend !== null && body?.monthlyStipend !== ''
        ? Number(body.monthlyStipend)
        : null
    if (monthlyStipend !== null && (!Number.isFinite(monthlyStipend) || monthlyStipend < 0)) {
      return NextResponse.json(
        { error: 'Monthly stipend must be a valid non-negative number.' },
        { status: 400 }
      )
    }

    const durationMonths =
      body?.durationMonths !== undefined && body?.durationMonths !== null && body?.durationMonths !== ''
        ? Number(body.durationMonths)
        : 3

    const portalOrigin = getPublicSiteUrl(request.nextUrl.origin)

    const result = await hireInternDirectly({
      fullName,
      phone,
      optionalEmail: body?.email ? String(body.email) : null,
      programId: body?.programId ? String(body.programId) : null,
      batchId: body?.batchId ? String(body.batchId) : null,
      teamId: body?.teamId ? String(body.teamId) : null,
      status: body?.status,
      roleTitle: body?.roleTitle ? String(body.roleTitle) : null,
      monthlyStipend,
      durationMonths,
      startDate: body?.startDate ? String(body.startDate) : null,
      issueOffer: Boolean(body?.issueOffer),
      portalOrigin,
      accessToken: auth.accessToken,
    })

    return NextResponse.json({ success: true, ...result })
  } catch (err: any) {
    console.error('POST /api/interns/hire failed:', err)
    return NextResponse.json(
      { error: err?.message || 'Failed to hire intern.' },
      { status: 400 }
    )
  }
}
