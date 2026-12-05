'use client'

import { ChevronLeft, ChevronRight, ImageOff } from 'lucide-react'
import { type KeyboardEvent, useState } from 'react'
import { cn } from '@matriz/react-utils'
import { Dialog } from './overlay'

export interface GalleryImage {
  id: string
  src: string
  alt: string
  caption?: string
}

export interface ImageGalleryProps {
  images: GalleryImage[]
  /** Accessible name for the gallery, e.g. "Fotos do produto". */
  label: string
  columns?: 2 | 3 | 4
  className?: string
}

const COLS = { 2: 'grid-cols-2', 3: 'grid-cols-2 sm:grid-cols-3', 4: 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4' } as const

/** Thumbnail grid that opens a keyboard-navigable lightbox (← → to browse, Esc to close). */
export function ImageGallery({ images, label, columns = 3, className }: ImageGalleryProps) {
  const [index, setIndex] = useState<number | null>(null)
  const open = index !== null
  const current = open ? images[index] : undefined
  const total = images.length

  const go = (step: number) => setIndex((i) => (i === null ? i : (i + step + total) % total))

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      go(1)
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      go(-1)
    }
  }

  if (total === 0) {
    return (
      <div className={cn('flex flex-col items-center gap-2 rounded-(--radius) border border-dashed border-border p-8 text-center text-sm text-muted-foreground', className)}>
        <ImageOff className="size-5" aria-hidden="true" />
        Nenhuma imagem ainda.
      </div>
    )
  }

  return (
    <>
      <ul aria-label={label} className={cn('grid gap-2', COLS[columns], className)}>
        {images.map((img, i) => (
          <li key={img.id}>
            <button
              type="button"
              onClick={() => setIndex(i)}
              className="group block aspect-square w-full overflow-hidden rounded-(--radius) border border-border bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              aria-label={`Ampliar: ${img.alt}`}
            >
              <img src={img.src} alt="" loading="lazy" decoding="async" className="size-full object-cover transition-transform duration-(--motion-base) group-hover:scale-105 motion-reduce:transition-none" />
            </button>
          </li>
        ))}
      </ul>

      <Dialog open={open} onOpenChange={(o) => !o && setIndex(null)} title={current?.alt ?? label} description={open ? `Imagem ${index + 1} de ${total}` : undefined} size="lg">
        {current ? (
          <div className="flex flex-col gap-3" onKeyDown={onKeyDown}>
            <div className="relative flex items-center justify-center overflow-hidden rounded-(--radius) bg-muted">
              <img src={current.src} alt={current.alt} className="max-h-[65dvh] w-auto object-contain" />
              {total > 1 ? (
                <>
                  <button type="button" onClick={() => go(-1)} aria-label="Imagem anterior" className="absolute left-2 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-popover/90 text-popover-foreground shadow-elev-2 hover:bg-popover focus-visible:outline-2 focus-visible:outline-ring">
                    <ChevronLeft className="size-5" aria-hidden="true" />
                  </button>
                  <button type="button" onClick={() => go(1)} aria-label="Próxima imagem" className="absolute right-2 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-popover/90 text-popover-foreground shadow-elev-2 hover:bg-popover focus-visible:outline-2 focus-visible:outline-ring">
                    <ChevronRight className="size-5" aria-hidden="true" />
                  </button>
                </>
              ) : null}
            </div>
            {current.caption ? <p className="text-pretty text-sm leading-relaxed text-muted-foreground">{current.caption}</p> : null}
            {total > 1 ? (
              <div role="group" aria-label="Escolher imagem" className="flex gap-2 overflow-x-auto pb-1">
                {images.map((img, i) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setIndex(i)}
                    aria-label={`Ver ${img.alt}`}
                    aria-current={i === index ? 'true' : undefined}
                    className={cn('size-14 shrink-0 overflow-hidden rounded-(--radius) border-2 focus-visible:outline-2 focus-visible:outline-ring', i === index ? 'border-primary' : 'border-transparent opacity-70 hover:opacity-100')}
                  >
                    <img src={img.src} alt="" className="size-full object-cover" />
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </Dialog>
    </>
  )
}
