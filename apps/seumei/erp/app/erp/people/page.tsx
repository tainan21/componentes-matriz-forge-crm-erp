import type { Metadata } from 'next'
import { PeopleScreen } from '@/screens/erp/people/people-screen'

export const metadata: Metadata = { title: 'Pessoas' }

export default function Page() {
  return <PeopleScreen />
}
