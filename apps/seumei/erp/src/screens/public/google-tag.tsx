import Script from 'next/script'
import { GTAG_ID_PATTERN } from '@/domain/onboarding/contracts'

/** Google tag (gtag.js) for the company's public pages. The ID is re-validated before it reaches the HTML. */
export function GoogleTag({ id }: { id: string | null | undefined }) {
  if (!id || !GTAG_ID_PATTERN.test(id)) return null
  return (
    <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${id}`} strategy="afterInteractive" />
      <Script id="seumei-gtag" strategy="afterInteractive">
        {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${id}');`}
      </Script>
    </>
  )
}
