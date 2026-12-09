import { NextRequest, NextResponse } from 'next/server'
import {
  deleteCouponAdminServer,
  toggleCouponAdminServer,
  verifyAdminJwtFromRequest,
} from '@/lib/server-crm-db'

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await verifyAdminJwtFromRequest(request, ['super_admin', 'manager'])
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status })
    }

    const { id } = await context.params
    const body = await request.json()
    if (typeof body?.isActive !== 'boolean') {
      return NextResponse.json({ error: 'isActive boolean is required.' }, { status: 400 })
    }

    const updated = await toggleCouponAdminServer(id, body.isActive, auth.accessToken)
    return NextResponse.json({ success: true, coupon: updated })
  } catch (err: any) {
    console.error('PATCH /api/coupons/[id] failed:', err)
    return NextResponse.json(
      { error: err?.message || 'Failed to update coupon status.' },
      { status: 400 }
    )
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await verifyAdminJwtFromRequest(request, ['super_admin', 'manager'])
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status })
    }

    const { id } = await context.params
    const deleted = await deleteCouponAdminServer(id, auth.accessToken)
    return NextResponse.json({ success: true, ...deleted })
  } catch (err: any) {
    console.error('DELETE /api/coupons/[id] failed:', err)
    return NextResponse.json(
      { error: err?.message || 'Failed to delete coupon.' },
      { status: 400 }
    )
  }
}
