import type { Metadata } from 'next'
import { buildReport, parseRange } from '@/domain/edge/aggregate'
import { TelemetryScreen } from '@/screens/erp/telemetry/telemetry-screen'

export const metadata: Metadata = { title: 'Telemetria · CRM' }
export const dynamic = 'force-dynamic'

export default async function Page({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const { range } = await searchParams
  return <TelemetryScreen report={buildReport(parseRange(range))} />
}
