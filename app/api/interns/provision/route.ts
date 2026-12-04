import { NextRequest, NextResponse } from 'next/server'
import { provisionInternOnApply } from '@/lib/server-crm-db'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const {
      applicationId,
      fullName,
      phone,
      email,
      programId,
      programTitle,
      utrNumber,
    } = body || {}

    if (!applicationId || !fullName || !phone || !utrNumber) {
      return NextResponse.json(
        { error: 'applicationId, fullName, phone, and utrNumber are required.' },
        { status: 400 }
      )
    }

    const portalOrigin =
      process.env.NEXT_PUBLIC_SITE_URL || request.nextUrl.origin || 'http://localhost:3000'

    const result = await provisionInternOnApply({
      applicationId: String(applicationId),
      fullName: String(fullName),
      phone: String(phone),
      optionalEmail: email ? String(email) : null,
      programId: programId ? String(programId) : null,
      programTitle: programTitle ? String(programTitle) : null,
      utrNumber: String(utrNumber),
      portalOrigin,
    })

    return NextResponse.json({ success: true, ...result })
  } catch (err: any) {
    console.error('POST /api/interns/provision failed:', err)
    return NextResponse.json(
      { error: err?.message || 'Failed to provision intern portal credentials.' },
      { status: 400 }
    )
  }
}
