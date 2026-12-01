'use server'

import { issueCode, verifyCode } from '@/domain/auth/otp'

export async function requestLoginCode(email: string) {
  return issueCode(email)
}

export async function confirmLoginCode(code: string) {
  const result = await verifyCode(code)
  if (!result.ok) return result
  // Account lookup (User → Company) plugs in here; the existing company session continues to scope data.
  return { ok: true as const, email: result.email, redirectTo: '/erp' }
}
