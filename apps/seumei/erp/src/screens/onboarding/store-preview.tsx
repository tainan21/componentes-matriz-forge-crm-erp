'use client'

import { ShoppingBag } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import type { CSSProperties } from 'react'
import { PRESET_PLACEHOLDER_HERO, STORE_PRESETS, storePublicUrl, withBrandAccent } from '@/domain/store/presets'
import { parseBrandThemeId } from '@matriz/themes'
import { cn } from '@matriz/react-utils'
import type { Draft } from './draft'

export function StorePreview({
  draft,
  compact = false,
  published = false,
}: {
  draft: Draft
  compact?: boolean
  published?: boolean
}) {
  const preset = STORE_PRESETS[draft.preset]
  const brand = parseBrandThemeId(draft.theme)
  const t = brand ? withBrandAccent(preset.tokens, brand.seed, preset.nativeMode) : preset.tokens
  const hero = draft.heroImageUrl || PRESET_PLACEHOLDER_HERO[draft.preset]
  const name = draft.displayName || draft.name || 'Sua loja'
  const headline = draft.headline || 'Sua primeira frase aparece aqui.'
  const description = draft.description || 'Conte em poucas palavras o que torna sua empresa especial.'

  const vars = {
    '--s-bg': t.background,
    '--s-fg': t.foreground,
    '--s-surface': t.surface,
    '--s-muted': t.muted,
    '--s-accent': t.accent,
    '--s-accent-fg': t.accentForeground,
    '--s-border': t.border,
    '--s-radius': t.radius,
  } as CSSProperties

  return (
    <figure className="flex w-full flex-col gap-3" aria-label={`Prévia da loja ${name}, identidade ${preset.label}`}>
      <div className="overflow-hidden rounded-[22px] border border-border bg-card shadow-lg">
        <div className="flex items-center gap-2 border-b border-border bg-card px-3 py-2">
          <span className="flex gap-1.5" aria-hidden="true">
            <span className="size-2.5 rounded-full bg-foreground/80" />
            <span className="size-2.5 rounded-full bg-foreground/40" />
            <span className="size-2.5 rounded-full bg-foreground/20" />
          </span>
          <span className="flex-1 truncate rounded-full bg-muted px-3 py-1 text-center font-mono text-xs text-muted-foreground">
            {storePublicUrl(draft.storeSlug, draft.subdomainEnabled)}
          </span>
        </div>

        <motion.div
          style={vars}
          animate={{ backgroundColor: t.background, color: t.foreground }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className={cn('relative flex flex-col', compact ? 'max-h-[340px] overflow-hidden' : 'min-h-[460px]')}
        >
          <AnimatePresence mode="wait" initial={false}>
            {draft.announcement && (
              <motion.p
                key="announcement"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden bg-[var(--s-accent)] text-center text-xs font-semibold uppercase tracking-widest text-[var(--s-accent-fg)]"
              >
                <span className="block px-4 py-2">{draft.announcement}</span>
              </motion.p>
            )}
          </AnimatePresence>

          <header className="flex items-center justify-between px-5 py-4">
            <span
              className={cn(
                'truncate text-lg font-bold tracking-tight',
                t.fontFamily === 'display' ? 'font-display' : 'font-sans',
              )}
            >
              {name}
            </span>
            <span
              className="flex items-center gap-1.5 rounded-[var(--s-radius)] border border-[var(--s-border)] px-3 py-1.5 text-xs font-medium"
              aria-hidden="true"
            >
              <ShoppingBag className="size-3.5" />
              Sacola
            </span>
          </header>

          <div className="px-5">
            <div className="relative aspect-[16/9] overflow-hidden rounded-[var(--s-radius)] border border-[var(--s-border)] bg-[var(--s-surface)]">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.img
                  key={hero}
                  src={hero}
                  alt=""
                  initial={{ opacity: 0, scale: 1.08 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute inset-0 size-full object-cover"
                />
              </AnimatePresence>
            </div>
          </div>

          <div className="flex flex-col gap-3 px-5 pb-6 pt-5">
            <motion.h3
              key={`${draft.preset}-${headline}`}
              initial={{ opacity: 0.4, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className={cn(
                'text-balance text-2xl font-bold leading-tight tracking-tight md:text-3xl',
                t.fontFamily === 'display' ? 'font-display' : 'font-sans',
                t.headingCase === 'upper' && 'uppercase',
              )}
            >
              {headline}
            </motion.h3>
            <p className="text-pretty text-sm leading-relaxed text-[var(--s-muted)]">{description}</p>
            <div className="flex flex-wrap gap-2 pt-1" aria-hidden="true">
              <span className="rounded-[var(--s-radius)] bg-[var(--s-accent)] px-4 py-2 text-sm font-semibold text-[var(--s-accent-fg)]">
                Ver produtos
              </span>
              <span className="rounded-[var(--s-radius)] border border-[var(--s-border)] px-4 py-2 text-sm font-medium">
                Falar com a loja
              </span>
            </div>
          </div>
        </motion.div>
      </div>
      <figcaption className="flex items-center justify-between px-1 text-xs text-muted-foreground">
        <span>
          <span className="font-semibold uppercase tracking-widest text-foreground">Loja · {preset.label}</span>
          <span className="mx-2" aria-hidden="true">
            ·
          </span>
          {preset.mood}
        </span>
        <span className="rounded-full border border-foreground/30 px-2 py-0.5 font-medium">{published ? 'Publicada' : 'Rascunho'}</span>
      </figcaption>
    </figure>
  )
}
