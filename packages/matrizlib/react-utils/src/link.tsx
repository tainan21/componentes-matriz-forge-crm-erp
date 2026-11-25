'use client'

import { type AnchorHTMLAttributes, type ComponentType, createContext, createElement, type ReactNode, type Ref, use } from 'react'

export type LinkLikeProps = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; ref?: Ref<HTMLAnchorElement>; prefetch?: boolean }
export type LinkComponent = ComponentType<LinkLikeProps>

function Anchor({ prefetch: _prefetch, ...props }: LinkLikeProps) {
  return <a {...props} />
}

const LinkContext = createContext<LinkComponent>(Anchor)

/**
 * Framework adapter: packages render links through this component so they never import a router.
 * The Next.js app passes `next/link`; Storybook/tests fall back to a plain anchor.
 */
export function LinkProvider({ component, children }: { component: LinkComponent; children: ReactNode }) {
  return <LinkContext value={component}>{children}</LinkContext>
}

export function useLinkComponent(): LinkComponent {
  return use(LinkContext)
}

/**
 * <MzLink href> renders the router link provided by <LinkProvider>. Prefer it over
 * `useLinkComponent()` in JSX: the provided component is stable for the app's lifetime,
 * and createElement keeps that identity out of the render-time component check.
 */
export function MzLink(props: LinkLikeProps) {
  return createElement(use(LinkContext), props)
}
