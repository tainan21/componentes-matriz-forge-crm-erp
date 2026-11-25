'use client'

import { Sparkles } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { businessArchetype } from '@/domain/archetype/archetype'
import { archetypeInput } from '../draft'
import { ThemePackPicker } from './setup-scenes'
import type { BusinessNiche, BusinessType, Currency, Language, OperationMode } from '@/domain/onboarding/contracts'
import { NICHES_BY_TYPE } from '@/domain/onboarding/contracts'
import { BUSINESS_TYPES, CURRENCIES, LANGUAGES, NICHES, OPERATION_MODES, TIMEZONES } from '@/domain/onboarding/copy'
import { deriveOperationType } from '@/domain/onboarding/domain'
import { EASE } from '@matriz/tokens'
import { ChoiceGrid, Disclosure, ImageField, SelectField, TextField } from '../fields'
import { CompanyProfileFields } from '../profile-fields'
import type { SceneProps } from './types'

/** Identity: 0 = logo (optional) + name (required), 1 = brand color. */
export function IdentityScene({ draft, mode, errors, onChange, part }: SceneProps & { part: 0 | 1 }) {
  if (part === 1) return <ThemePackPicker draft={draft} errors={errors} onChange={onChange} />
  return (
    <div className="flex flex-col gap-6">
      <ImageField
        id="logo"
        label="Logo da empresa"
        requirement="optional"
        value={draft.logo}
        onChange={(logo) => onChange({ logo })}
        error={errors['logo.url']}
        altFallback={`Logo de ${draft.name || 'sua empresa'}`}
        hint="PNG, JPG ou WebP."
      />
      <TextField
        id="name"
        label="Nome da empresa"
        requirement="required"
        value={draft.name}
        onChange={(name) => onChange({ name })}
        placeholder="Ex.: Ateliê da Rua 7"
        maxLength={80}
        autoFocus
        size="lg"
        autoComplete="organization"
        error={errors.name}
      />
      {mode === 'ADVANCED' && (
        <Disclosure title="Endereço e documento">
          <TextField
            id="slug"
            label="Endereço"
            requirement="required"
            prefix="seumei.com.br/"
            value={draft.slug}
            onChange={(slug) => onChange({ slug: slug.toLowerCase() })}
            error={errors.slug}
          />
          <TextField
            id="registrationDocument"
            label="CNPJ ou CPF"
            requirement="optional"
            inputMode="numeric"
            value={draft.registrationDocument}
            onChange={(registrationDocument) => onChange({ registrationDocument })}
            placeholder="00.000.000/0001-00"
            maxLength={32}
            error={errors.registrationDocument}
          />
        </Disclosure>
      )}
    </div>
  )
}

export function BusinessScene({ draft, errors, onChange }: SceneProps) {
  const niches = draft.businessType ? NICHES_BY_TYPE[draft.businessType] : []
  return (
    <div className="flex flex-col gap-8">
      <ChoiceGrid<BusinessType>
        name="businessType"
        legend="Tipo de negócio"
        requirement="required"
        value={draft.businessType}
        onChange={(businessType) => onChange({ businessType })}
        error={errors.businessType}
        options={(Object.keys(BUSINESS_TYPES) as BusinessType[]).map((value) => ({ value, ...BUSINESS_TYPES[value] }))}
      />
      <AnimatePresence initial={false}>
        {niches.length > 0 && (
          <motion.div
            key={draft.businessType}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.4, ease: EASE }}
            className="overflow-hidden"
          >
            <ChoiceGrid<BusinessNiche>
              name="niche"
              legend="Qual desses parece mais com você?"
              requirement="recommended"
              columns={3}
              dense
              value={draft.niche}
              onChange={(niche) => onChange({ niche: niche === draft.niche ? null : niche })}
              error={errors.niche}
              hint="Opcional."
              options={niches.map((value) => ({ value, label: NICHES[value] }))}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export function OperationScene({ draft, errors, onChange }: SceneProps) {
  const legacy = deriveOperationType(draft.operationModes)
  const archetype = businessArchetype({ ...archetypeInput(draft), operationModes: [] })
  const suggested = archetype.suggestedModes
  const matches = suggested.length === draft.operationModes.length && suggested.every((m) => draft.operationModes.includes(m))
  return (
    <div className="flex flex-col gap-4">
      {(draft.niche || draft.businessType) && !matches && (
        <button
          type="button"
          onClick={() => onChange({ operationModes: suggested })}
          className="flex items-center gap-2 self-start rounded-full border border-border bg-card px-4 py-2 text-sm font-medium transition-colors hover:bg-muted"
        >
          <Sparkles className="size-4 shrink-0" aria-hidden="true" />
          Comum em {archetype.label.toLowerCase()}: {suggested.map((m) => OPERATION_MODES[m].label).join(' + ')}
        </button>
      )}
      <ChoiceGrid<OperationMode>
        multiple
        name="operationModes"
        legend="Como você atende"
        requirement="required"
        columns={1}
        value={draft.operationModes}
        onChange={(operationModes) => onChange({ operationModes })}
        error={errors.operationModes}
        options={(Object.keys(OPERATION_MODES) as OperationMode[]).map((value) => ({ value, ...OPERATION_MODES[value] }))}
      />
      <AnimatePresence>
        {legacy === 'HYBRID' && (
          <motion.p
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="rounded-2xl bg-muted p-4 text-sm leading-relaxed"
          >
            Mais de um canal: tudo num lugar só.
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  )
}

export function LocalizationScene({ draft, mode, errors, onChange }: SceneProps) {
  const advanced = mode === 'ADVANCED'
  return (
    <div className="flex flex-col gap-6">
      <TextField
        id="city"
        label="Cidade"
        requirement="required"
        value={draft.city}
        onChange={(city) => onChange({ city })}
        placeholder="Ex.: Tatuí"
        autoFocus
        size="lg"
        autoComplete="address-level2"
        maxLength={80}
        error={errors.city}
      />
      <Disclosure title="Endereço e contato">
        <CompanyProfileFields />
      </Disclosure>
      {advanced ? (
        <Disclosure title="Moeda, idioma e fuso">
        <div className="grid gap-5 sm:grid-cols-2">
          <SelectField id="country" label="País" requirement="required" value="BR" onChange={() => {}} options={[{ value: 'BR', label: 'Brasil' }]} />
          <SelectField<Currency>
            id="currency"
            label="Moeda"
            requirement="required"
            value={draft.currency}
            onChange={(currency) => onChange({ currency })}
            options={(Object.keys(CURRENCIES) as Currency[]).map((value) => ({ value, label: CURRENCIES[value] }))}
          />
          <SelectField<Language>
            id="language"
            label="Idioma do sistema"
            requirement="required"
            value={draft.language}
            onChange={(language) => onChange({ language })}
            options={(Object.keys(LANGUAGES) as Language[]).map((value) => ({ value, label: LANGUAGES[value].label }))}
          />
          <SelectField
            id="timezone"
            label="Fuso horário"
            requirement="required"
            value={draft.timezone}
            onChange={(timezone) => onChange({ timezone })}
            options={TIMEZONES.map((t) => ({ value: t.id, label: t.label }))}
          />
        </div>
        </Disclosure>
      ) : (
        <Disclosure title="Brasil · Real brasileiro · Português">
          <p className="text-sm leading-relaxed text-muted-foreground">
            Para mudar, use o modo avançado.
          </p>
        </Disclosure>
      )}
    </div>
  )
}
