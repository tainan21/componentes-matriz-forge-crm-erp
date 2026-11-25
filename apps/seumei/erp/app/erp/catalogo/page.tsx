import { redirect } from 'next/navigation'

/** "Catálogo" is the label everywhere; /erp/products is the canonical route. Filters in the URL survive the hop. */
export default async function LegacyCatalogPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(await searchParams)) if (typeof v === 'string') q.set(k, v)
  redirect(q.size ? `/erp/products?${q}` : '/erp/products')
}
