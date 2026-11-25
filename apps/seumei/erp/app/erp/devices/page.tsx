import { redirect } from 'next/navigation'

/** Alias: devices are configured under Configurações. */
export default function Page() {
  redirect('/erp/settings/devices')
}
