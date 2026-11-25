import { redirect } from 'next/navigation'

/** Equipe moved into Configurações; old links keep working. */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(await searchParams)) if (typeof v === 'string') q.set(k, v)
  redirect(q.size ? `/erp/settings/team?${q}` : '/erp/settings/team')
}
