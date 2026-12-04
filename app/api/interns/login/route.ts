import { NextRequest, NextResponse } from 'next/server'
import { loginInternWithMobileOrEmail } from '@/lib/server-crm-db'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const identifier = body?.identifier ? String(body.identifier) : ''
    const password = body?.password ? String(body.password) : ''

    const result = await loginInternWithMobileOrEmail(identifier, password)
    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 401 })
    }

    return NextResponse.json({
      success: true,
      user: result.user,
      session: {
        access_token: result.session.access_token,
        refresh_token: result.session.refresh_token,
      },
    })
  } catch (err: any) {
    console.error('POST /api/interns/login failed:', err)
    return NextResponse.json(
      { error: err?.message || 'Authentication failed.' },
      { status: 500 }
    )
  }
}
