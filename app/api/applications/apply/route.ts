import { NextRequest, NextResponse } from 'next/server'
import { submitApplicationWithCouponServer } from '@/lib/server-crm-db'
import { getPublicSiteUrl } from '@/lib/site-url'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const {
      programId,
      programTitle,
      applicantName,
      phone,
      email,
      coverLetter,
      resumePath,
      utrNumber,
      qrCodeId,
      couponCode,
    } = body || {}

    if (!programId || !applicantName || !phone) {
      return NextResponse.json(
        { error: 'Program selection, full name, and WhatsApp / mobile number are required.' },
        { status: 400 }
      )
    }

    const portalOrigin = getPublicSiteUrl(request.nextUrl.origin)

    const result = await submitApplicationWithCouponServer({
      programId: String(programId),
      programTitle: programTitle ? String(programTitle) : null,
      applicantName: String(applicantName).trim(),
      phone: String(phone).trim(),
      email: email ? String(email).trim() : null,
      coverLetter: coverLetter ? String(coverLetter).trim() : null,
      resumePath: resumePath ? String(resumePath).trim() : null,
      utrNumber: utrNumber ? String(utrNumber).trim() : '',
      qrCodeId: qrCodeId ? String(qrCodeId) : null,
      couponCode: couponCode ? String(couponCode).trim() : null,
      portalOrigin,
    })

    return NextResponse.json({ success: true, ...result })
  } catch (err: any) {
    console.error('POST /api/applications/apply failed:', err)
    return NextResponse.json(
      { error: err?.message || 'Failed to submit application.' },
      { status: 400 }
    )
  }
}
