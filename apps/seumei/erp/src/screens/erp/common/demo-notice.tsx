import { FlaskConical } from 'lucide-react'
import type { ReactNode } from 'react'
import { Callout } from '@matriz/blocks'
import { Badge } from '@matriz/primitives'

/** One honest label for management features that are demonstrative in this phase. */
export function DemoNotice({ title = 'Demonstrativo', children }: { title?: string; children: ReactNode }) {
  return (
    <Callout tone="neutral" icon={<FlaskConical aria-hidden="true" />} title={title}>
      {children}
    </Callout>
  )
}

export function DemoBadge({ label = 'Demonstrativo' }: { label?: string }) {
  return <Badge tone="neutral">{label}</Badge>
}
