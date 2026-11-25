'use client'

import type { StorePreset } from '@/domain/onboarding/contracts'
import { STORE_PRESETS, STORE_PRESET_ORDER, storePublicUrl } from '@/domain/store/presets'
import { ChoiceGrid, ImageField, RequirementBadge, TextAreaField, TextField, ToggleRow } from '../fields'
import { StoreTemplatePicker } from './store-template-picker'
import { StoreProfileFields } from '../profile-fields'
import type { SceneProps } from './types'

const FUTURE = ['Horário de funcionamento', 'Pagamento online', 'Entrega e retirada', 'Domínio próprio', 'SEO e analytics']

export function StoreScene({ draft, errors, onChange }: SceneProps) {
  return (
    <div className="flex flex-col gap-7">
      <TextField
        id="displayName"
        label="Nome público da loja"
        requirement="required"
        value={draft.displayName}
        onChange={(displayName) => onChange({ displayName })}
        maxLength={80}
        error={errors.displayName}
        hint={
          draft.displayName === draft.name
            ? 'Começa igual ao nome da empresa. Mude se sua marca de vitrine for outra.'
            : `Diferente da empresa (${draft.name}). Tudo certo.`
        }
      />
      <TextField
        id="storeSlug"
        label="Qual endereço você quer para sua loja?"
        requirement="required"
        prefix={draft.subdomainEnabled ? undefined : 'seumei.com.br/loja/'}
        value={draft.storeSlug}
        onChange={(storeSlug) => onChange({ storeSlug: storeSlug.toLowerCase().replace(/\s+/g, '-') })}
        error={errors.storeSlug}
        hint={`Seus clientes vão acessar ${storePublicUrl(draft.storeSlug, draft.subdomainEnabled)}`}
      />
      <ToggleRow
        id="subdomainEnabled"
        label="Usar subdomínio"
        hint="Sua loja em um endereço próprio dentro do SeuMei. A ativação acontece depois, sem travar nada aqui."
        checked={draft.subdomainEnabled}
        onChange={(subdomainEnabled) => onChange({ subdomainEnabled })}
      />
      <StoreProfileFields city={draft.city} />
    </div>
  )
}

export function StoreLookScene({ draft, errors, onChange }: SceneProps) {
  return (
    <div className="flex flex-col gap-7">
      <StoreTemplatePicker draft={draft} />
      <ChoiceGrid<StorePreset>
        name="preset"
        legend="Tema da loja"
        requirement="recommended"
        hint="Vale só para a loja pública e não muda o tema do ERP. Mais temas visuais ficam disponíveis no Store Studio."
        value={draft.preset}
        onChange={(preset) => onChange({ preset })}
        error={errors.preset}
        dense
        options={STORE_PRESET_ORDER.map((id) => {
          const p = STORE_PRESETS[id]
          return {
            value: id,
            label: p.label,
            hint: p.bestFor,
            visual: (
              <span
                className="mb-2 flex h-12 items-end gap-1.5 overflow-hidden border p-2"
                style={{ backgroundColor: p.tokens.background, borderColor: p.tokens.border, borderRadius: `min(${p.tokens.radius}, 14px)` }}
                aria-hidden="true"
              >
                <span className="h-2 w-10 rounded-full" style={{ backgroundColor: p.tokens.foreground }} />
                <span className="ml-auto h-5 w-9" style={{ backgroundColor: p.tokens.accent, borderRadius: `min(${p.tokens.radius}, 10px)` }} />
              </span>
            ),
          }
        })}
      />

      <TextField
        id="headline"
        label="Qual é a primeira frase que seu cliente verá?"
        requirement="required"
        value={draft.headline}
        onChange={(headline) => onChange({ headline })}
        placeholder="Ex.: Feito à mão, entregue com carinho."
        maxLength={80}
        error={errors.headline}
      />

      <TextAreaField
        id="description"
        label="Como você apresentaria sua empresa para quem acabou de chegar?"
        requirement="required"
        value={draft.description}
        onChange={(description) => onChange({ description })}
        maxLength={280}
        error={errors.description}
      />

      <TextField
        id="announcement"
        label="Aviso no topo"
        requirement="optional"
        value={draft.announcement}
        onChange={(announcement) => onChange({ announcement })}
        placeholder="Ex.: Pedidos até 22h"
        maxLength={60}
        error={errors.announcement}
      />

      <ImageField
        id="heroImage"
        label="Imagem de capa"
        requirement="optional"
        aspect="wide"
        value={draft.heroImageUrl ? { url: draft.heroImageUrl, alt: '' } : null}
        onChange={(v) => onChange({ heroImageUrl: v?.url ?? '' })}
        error={errors.heroImageUrl}
        altFallback={`Capa da loja ${draft.displayName}`}
        hint="Sem imagem, usamos a capa do tema escolhido. Nada disso vai ao ar até você publicar."
      />

      <div className="flex flex-col gap-3 rounded-2xl bg-muted p-4">
        <p className="flex items-center gap-2 text-sm font-medium">
          Chegando depois, direto no ERP
          <RequirementBadge requirement="optional" />
        </p>
        <ul className="flex flex-wrap gap-2">
          {FUTURE.map((f) => (
            <li key={f} className="rounded-full border border-foreground/20 px-3 py-1 text-xs text-muted-foreground">
              {f}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
