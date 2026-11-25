'use client'

import { Check } from 'lucide-react'
import type { StoreExperienceConfig } from '@/domain/store/experience'
import { STORE_FONT_STACK, STORE_THEME_LIBRARY, STORE_THEME_ORDER, type StoreMode, type StorePreviewTokens, type StoreThemeId } from '@/domain/store/presets'
import { STORE_TEMPLATES } from '@/domain/store/templates'
import { Badge, SegmentedControl, Switch } from '@matriz/primitives'
import { cn } from '@matriz/react-utils'

function Half({ t, label }: { t: StorePreviewTokens; label: string }) {
  return (
    <div className="flex flex-1 flex-col justify-between gap-2 p-2.5" style={{ background: t.background, color: t.foreground }}>
      <span className={cn('text-sm font-bold leading-none', t.headingCase === 'upper' && 'uppercase tracking-wide')} style={{ fontFamily: STORE_FONT_STACK[t.fontFamily] }}>
        Aa
      </span>
      <span className="flex items-center gap-1">
        <span className="h-3.5 w-8" style={{ background: t.accent, borderRadius: `min(${t.radius}, 8px)` }} />
        <span className="size-3.5 border" style={{ background: t.surface, borderColor: t.border, borderRadius: `min(${t.radius}, 8px)` }} />
      </span>
      <span className="sr-only">{label}</span>
    </div>
  )
}

export function ThemePanel({
  config,
  onTheme,
  onMode,
  onToggle,
  onBrand,
  companyBrand,
}: {
  config: StoreExperienceConfig
  onTheme: (id: StoreThemeId) => void
  onMode: (m: StoreMode) => void
  onToggle: (v: boolean) => void
  onBrand: (hex: string | null) => void
  /** Brand color chosen for the ERP ("Sua marca"), offered first so both match. */
  companyBrand: string | null
}) {
  const template = STORE_TEMPLATES[config.templateId]
  const suggested = new Set<StoreThemeId>([template.preset, ...template.altPresets])
  const order = [...STORE_THEME_ORDER].sort((a, b) => Number(suggested.has(b)) - Number(suggested.has(a)))
  const styleAccent = STORE_THEME_LIBRARY[config.themeId].variants.light.accent
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm leading-relaxed text-muted-foreground">Escolha um estilo de vitrine. A cor da marca pode ser a mesma do ERP, para tudo combinar.</p>
      <div className="flex flex-col gap-3 rounded-xl border border-border p-3">
        <Switch
          size="sm"
          checked={config.brandAccent !== null}
          onCheckedChange={(on) => onBrand(on ? (companyBrand ?? styleAccent) : null)}
          label="Usar a cor da minha marca"
        />
        {config.brandAccent !== null && (
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 rounded-full border border-input py-1 pl-1 pr-3 text-sm">
              <input type="color" value={config.brandAccent} onChange={(e) => onBrand(e.target.value)} className="size-7 cursor-pointer rounded-full border-0 bg-transparent p-0" aria-label="Cor da marca na loja" />
              <span className="font-mono text-xs uppercase">{config.brandAccent}</span>
            </label>
            {companyBrand && companyBrand !== config.brandAccent && (
              <button type="button" onClick={() => onBrand(companyBrand)} className="text-sm font-medium underline-offset-4 hover:underline">
                Igual ao ERP
              </button>
            )}
          </div>
        )}
        <p className="text-xs leading-relaxed text-muted-foreground">Ajustamos o tom no claro e no escuro para o botão continuar legível.</p>
      </div>
      <div className="flex flex-col gap-3 rounded-xl border border-border p-3">
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">Modo padrão para o cliente</span>
          <SegmentedControl label="Modo padrão" size="sm" value={config.colorMode.default} onValueChange={onMode} options={[{ value: 'light', label: 'Claro' }, { value: 'dark', label: 'Escuro' }]} />
        </div>
        <Switch size="sm" checked={config.colorMode.visitorToggle} onCheckedChange={onToggle} label="Cliente pode alternar claro/escuro" />
      </div>
      <ul className="grid grid-cols-2 gap-2" aria-label="Temas visuais da loja">
        {order.map((id) => {
          const th = STORE_THEME_LIBRARY[id]
          const active = config.themeId === id
          return (
            <li key={id}>
              <button
                type="button"
                onClick={() => onTheme(id)}
                aria-pressed={active}
                className={cn('flex w-full flex-col overflow-hidden rounded-xl border-2 text-left transition-colors', active ? 'border-border-strong shadow-hard' : 'border-border hover:border-border-strong/50')}
              >
                <span className="flex h-16">
                  <Half t={th.variants.light} label="Claro" />
                  <Half t={th.variants.dark} label="Escuro" />
                </span>
                <span className="flex flex-col gap-0.5 bg-card p-2">
                  <span className="flex items-center gap-1 text-sm font-semibold">
                    {active && <Check className="size-3.5" aria-hidden="true" />}
                    {th.label}
                  </span>
                  <span className="line-clamp-2 text-[11px] leading-snug text-muted-foreground">{th.bestFor}</span>
                  <span className="flex flex-wrap gap-1 pt-0.5">
                    {suggested.has(id) && <Badge tone="success">Combina</Badge>}
                    {th.isNew && <Badge tone="brand">Novo</Badge>}
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      <p className="text-xs leading-relaxed text-muted-foreground">Cada tema tem versão clara e escura desenhadas à parte, com contraste AA para texto e botões.</p>
    </div>
  )
}
