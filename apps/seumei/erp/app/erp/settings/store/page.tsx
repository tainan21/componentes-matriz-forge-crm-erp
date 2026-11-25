import { redirect } from 'next/navigation'

/** Alias: the area already lives at /erp/store. */
export default function Page() {
  redirect('/erp/store')
}
