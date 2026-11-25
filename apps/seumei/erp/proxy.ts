import { type NextRequest, NextResponse } from 'next/server'

const COOKIE = 'seumei_company'

/** Prototype stand-in for auth: provisions a sandbox company session cookie. */
export function proxy(request: NextRequest) {
  const existing = request.cookies.get(COOKIE)?.value
  if (existing && /^cmp_[a-z0-9-]{8,}$/.test(existing)) return NextResponse.next()

  const companyId = `cmp_${crypto.randomUUID()}`
  request.cookies.set(COOKIE, companyId)
  const response = NextResponse.next({ request })
  response.cookies.set(COOKIE, companyId, {
    httpOnly: true,
    sameSite: 'none',
    secure: true,
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  })
  return response
}

export const config = {
  // /demo/start needs the session too: without it the first visit fell back to the onboarding.
  matcher: ['/onboarding/:path*', '/erp/:path*', '/crm/:path*', '/crm', '/demo/:path*'],
}
