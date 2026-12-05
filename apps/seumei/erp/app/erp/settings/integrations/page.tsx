import { redirect } from 'next/navigation'

/** Integrações live in one place: the hub also shows connection health. Old links keep working. */
export default function Page() {
  redirect('/erp/integrations')
}
