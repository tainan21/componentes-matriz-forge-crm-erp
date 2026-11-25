import { redirect } from 'next/navigation'

/** Alias: the area already lives at /erp/notifications/preferences. */
export default function Page() {
  redirect('/erp/notifications/preferences')
}
