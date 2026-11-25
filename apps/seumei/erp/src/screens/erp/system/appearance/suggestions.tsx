'use client'

import { ImageUp, Info, Sparkles, Wand2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { type PaletteSuggestion, dominantColors, suggestThemesFromColors } from '@/domain/theme/color'
import { suggestThemesForBusiness } from '@/domain/theme/policy'
import { Callout, Panel } from '@matriz/blocks'
import { Badge, Button, Spinner } from '@matriz/primitives'
import { findTheme } from '@matriz/themes'
import { traitsLabel } from './theme-gallery'

type LogoState = { status: 'idle' } | { status: 'busy' } | { status: 'error'; message: string } | { status: 'done'; source: string; colors: { hex: string; weight: number }[]; ranked: PaletteSuggestion[] }

/** Runs only in this browser: the image is drawn on a small canvas and never uploaded. */
function analyzeImage(url: string): Promise<{ hex: string; weight: number }[]> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      try {
        const size = 64
        const canvas = document.createElement('canvas')
        canvas.width = size
        canvas.height = size
        const ctx = canvas.getContext('2d', { willReadFrequently: true })
        if (!ctx) return reject(new Error('canvas'))
        ctx.drawImage(img, 0, 0, size, size)
        resolve(dominantColors(ctx.getImageData(0, 0, size, size).data))
      } catch (e) {
        reject(e)
      }
    }
    img.onerror = () => reject(new Error('load'))
    img.src = url
  })
}

export interface SuggestionTarget {
  label: string
  run: (themeId: string) => void
}

export function SuggestionsPanel({ niche, businessType, logoUrl, targets }: { niche: string | null; businessType: string | null; logoUrl: string | null; targets: SuggestionTarget[] }) {
  const business = suggestThemesForBusiness(niche, businessType)
  const [logo, setLogo] = useState<LogoState>({ status: 'idle' })
  const fileRef = useRef<HTMLInputElement>(null)

  const run = async (url: string, source: string) => {
    setLogo({ status: 'busy' })
    try {
      const colors = await analyzeImage(url)
      if (colors.length === 0) return setLogo({ status: 'error', message: 'Não encontramos cores marcantes nessa imagem (ela parece só preto e branco ou transparente).' })
      setLogo({ status: 'done', source, colors, ranked: suggestThemesFromColors(colors) })
    } catch {
      setLogo({ status: 'error', message: 'Não conseguimos ler essa imagem. Tente um PNG ou JPG.' })
    }
  }

  const actions = (themeId: string) => (
    <div className="flex flex-wrap gap-2">
      {targets.map((t, i) => (
        <Button key={t.label} size="sm" variant={i === 0 ? 'secondary' : 'ghost'} onClick={() => t.run(themeId)}>
          {t.label}
        </Button>
      ))}
    </div>
  )

  return (
    <div className="flex flex-col gap-6">
      <Callout tone="info" title="Sugestões explicáveis, nunca automáticas">
        As recomendações vêm de regras simples e da análise de cores feita aqui no navegador. Nada é aplicado sem você confirmar, e a loja pública não muda.
      </Callout>
      <Panel title="Pelo seu tipo de negócio" description="Combinações que costumam funcionar bem no dia a dia de negócios parecidos.">
        <ul className="grid gap-3 md:grid-cols-3">
          {business.map((s) => {
            const t = findTheme('seumei', s.theme)
            if (!t) return null
            return (
              <li key={s.theme} className="flex flex-col gap-3 rounded-2xl border border-border p-4">
                <span className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{t.label}</span>
                  <Badge tone="brand" icon={<Sparkles aria-hidden="true" />}>
                    Sugerido
                  </Badge>
                </span>
                <span className="text-xs text-muted-foreground">{traitsLabel(t)}</span>
                <p className="text-pretty text-sm">{s.reason}</p>
                <div className="mt-auto">{actions(t.id)}</div>
              </li>
            )
          })}
        </ul>
      </Panel>
      <Panel
        title="Pela sua logo"
        description="Encontramos as cores dominantes e indicamos temas que conversam com elas. O tema continua independente da marca."
        actions={
          <div className="flex flex-wrap gap-2">
            {logoUrl && (
              <Button size="sm" variant="secondary" icon={<Wand2 aria-hidden="true" />} onClick={() => run(logoUrl, 'Logo da empresa')} loading={logo.status === 'busy'}>
                Analisar logo da empresa
              </Button>
            )}
            <Button size="sm" variant="ghost" icon={<ImageUp aria-hidden="true" />} onClick={() => fileRef.current?.click()}>
              Testar outra imagem
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              aria-label="Escolher imagem para análise de cores"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (!f) return
                const reader = new FileReader()
                reader.onload = () => typeof reader.result === 'string' && run(reader.result, f.name)
                reader.readAsDataURL(f)
                e.target.value = ''
              }}
            />
          </div>
        }
      >
        {logo.status === 'idle' && (
          <p className="flex items-start gap-2 text-sm text-muted-foreground">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {logoUrl ? 'Clique em analisar para ver as sugestões. A imagem não sai do seu navegador.' : 'Sua empresa ainda não tem logo cadastrada. Teste com qualquer imagem: ela não sai do seu navegador.'}
          </p>
        )}
        {logo.status === 'busy' && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
            <Spinner /> Lendo as cores…
          </p>
        )}
        {logo.status === 'error' && <Callout tone="warning">{logo.message}</Callout>}
        {logo.status === 'done' && (
          <div className="flex flex-col gap-4" aria-live="polite">
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <span className="text-muted-foreground">Cores de {logo.source}:</span>
              {logo.colors.map((c) => (
                <span key={c.hex} className="flex items-center gap-1.5 rounded-full border border-border py-0.5 pl-0.5 pr-2.5">
                  <span className="size-5 rounded-full border border-border" style={{ background: c.hex }} aria-hidden="true" />
                  <span className="font-mono text-xs">{c.hex}</span>
                  <span className="tabular text-xs text-muted-foreground">{Math.round(c.weight * 100)}%</span>
                </span>
              ))}
            </div>
            <ul className="grid gap-3 md:grid-cols-3">
              {logo.ranked.map((s) => (
                <li key={s.theme.id} className="flex flex-col gap-3 rounded-2xl border border-border p-4">
                  <span className="font-semibold">{s.theme.label}</span>
                  <p className="text-pretty text-sm">{s.reason}</p>
                  <ul className="flex flex-wrap gap-2" aria-label="Paleta complementar sugerida">
                    {s.palette.map((p) => (
                      <li key={p.role} className="flex items-center gap-1.5 text-xs">
                        <span className="size-4 rounded border border-border" style={{ background: p.hex }} aria-hidden="true" />
                        <span>{p.role}</span>
                        <span className="font-mono text-muted-foreground">{p.hex}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-auto">{actions(s.theme.id)}</div>
                </li>
              ))}
            </ul>
            <p className="text-xs text-muted-foreground">A paleta complementar é uma referência para materiais da marca. Os temas oficiais não são reescritos com essas cores.</p>
          </div>
        )}
      </Panel>
    </div>
  )
}
