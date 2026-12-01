import type { Metadata } from 'next'
import { decodeInvite } from '@/domain/auth/invite'
import { InviteAcceptScreen } from '@/screens/auth/invite-accept-screen'
import { SiteNotFound } from '@/screens/common/not-found-variants'

export const metadata: Metadata = { title: 'Convite · SeuMei', robots: { index: false } }

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const invite =
    token === 'demo'
      ? { company: 'Padaria Aurora', inviter: 'Marina Costa', name: 'Lucas Andrade', email: 'lucas@exemplo.com.br', role: 'cashier' as const }
      : decodeInvite(token)
  if (!invite) return <SiteNotFound />
  return <InviteAcceptScreen invite={invite} />
}
