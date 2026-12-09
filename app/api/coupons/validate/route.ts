import { NextRequest, NextResponse } from 'next/server'
import { validateCouponCodeServer } from '@/lib/server-crm-db'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const code = body?.code ? String(body.code).trim() : ''
    if (!code) {
      return NextResponse.json({ error: 'Please enter a coupon code.' }, { status: 400 })
    }

    const coupon = await validateCouponCodeServer(code)
    return NextResponse.json({ success: true, coupon })
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Invalid coupon code.' },
      { status: 400 }
    )
  }
}
