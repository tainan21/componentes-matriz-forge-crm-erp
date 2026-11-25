import type { Metadata } from 'next'
import { CrmTasks } from '@/screens/crm/crm-tasks'

export const metadata: Metadata = { title: 'Tarefas' }

export default function Page() {
  return <CrmTasks />
}
