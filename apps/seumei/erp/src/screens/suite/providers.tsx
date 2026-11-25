'use client'

import { MotionConfig } from 'motion/react'
import NextLink from 'next/link'
import type { ReactNode } from 'react'
import { ToastProvider } from '@matriz/blocks'
import { type LinkLikeProps, LinkProvider } from '@matriz/react-utils'

export function RouterLink({ href, prefetch, ...props }: LinkLikeProps) {
  return <NextLink href={href} prefetch={prefetch} {...props} />
}

/**
 * Client roots shared by every SeuMei app (ERP, CRM…): router link adapter, motion policy and
 * toasts. Each app mounts this itself; no app is nested inside another one's layout.
 */
export function SuiteProviders({ children }: { children: ReactNode }) {
  return (
    <LinkProvider component={RouterLink}>
      {/* Springs (menu pill, drawers) follow the OS "reduce motion" setting, like the onboarding already does. */}
      <MotionConfig reducedMotion="user">
        <ToastProvider>{children}</ToastProvider>
      </MotionConfig>
    </LinkProvider>
  )
}
