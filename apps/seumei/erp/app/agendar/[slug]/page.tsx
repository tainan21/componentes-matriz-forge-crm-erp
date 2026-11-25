import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { repository } from '@/domain/onboarding/repository'
import { getCompanyContext } from '@/domain/onboarding/session'
import { PublicBookingApp } from '@/screens/public/booking-app'
import { GoogleTag } from '@/screens/public/google-tag'

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  return { title: `Agendar horário · ${slug}`, description: 'Escolha o serviço e o horário. Confirmação pelo WhatsApp.', robots: { index: false } }
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const ctx = await getCompanyContext()
  const snapshot = repository.load(ctx.companyId)
  if (!snapshot || snapshot.company.slug !== slug) notFound()
  return (
    <>
      <GoogleTag id={snapshot.setup.tracking?.gtagId} />
      <PublicBookingApp
        companyId={snapshot.company.id}
        companyName={snapshot.company.name}
        seedOptions={{ niche: snapshot.setup.businessNiche, businessType: snapshot.setup.businessType }}
        isServices={snapshot.setup.businessType === 'SERVICES'}
      />
    </>
  )
}
