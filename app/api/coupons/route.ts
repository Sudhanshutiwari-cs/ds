import { NextRequest, NextResponse } from 'next/server'
import {
  createCouponAdminServer,
  listCouponsAdminServer,
  verifyAdminJwtFromRequest,
} from '@/lib/server-crm-db'

export async function GET(request: NextRequest) {
  try {
    const auth = await verifyAdminJwtFromRequest(request, ['super_admin', 'manager'])
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status })
    }

    const coupons = await listCouponsAdminServer(auth.accessToken)
    return NextResponse.json({ success: true, coupons })
  } catch (err: any) {
    console.error('GET /api/coupons failed:', err)
    return NextResponse.json(
      { error: err?.message || 'Failed to load coupon codes.' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await verifyAdminJwtFromRequest(request, ['super_admin', 'manager'])
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status })
    }

    const body = await request.json()
    const code = body?.code ? String(body.code).trim() : ''
    const discountType = body?.discountType === 'percent' ? 'percent' : 'flat'
    const discountValue = Number(body?.discountValue)
    const maxUses =
      body?.maxUses !== undefined && body?.maxUses !== null && body?.maxUses !== ''
        ? Number(body.maxUses)
        : null

    if (!code) {
      return NextResponse.json({ error: 'Coupon code is required.' }, { status: 400 })
    }
    if (!Number.isFinite(discountValue) || discountValue <= 0) {
      return NextResponse.json({ error: 'Discount value must be greater than 0.' }, { status: 400 })
    }
    if (discountType === 'percent' && discountValue > 100) {
      return NextResponse.json({ error: 'Percentage discount cannot exceed 100%.' }, { status: 400 })
    }
    if (maxUses !== null && (!Number.isFinite(maxUses) || maxUses < 1)) {
      return NextResponse.json({ error: 'Max redemption limit must be at least 1.' }, { status: 400 })
    }

    const created = await createCouponAdminServer(
      {
        code,
        description: body?.description ? String(body.description) : null,
        discountType,
        discountValue,
        maxUses: maxUses !== null ? Math.round(maxUses) : null,
        expiresAt: body?.expiresAt ? String(body.expiresAt) : null,
        isActive: body?.isActive !== false,
      },
      auth.accessToken
    )

    return NextResponse.json({ success: true, coupon: created })
  } catch (err: any) {
    console.error('POST /api/coupons failed:', err)
    return NextResponse.json(
      { error: err?.message || 'Failed to create coupon code.' },
      { status: 400 }
    )
  }
}
