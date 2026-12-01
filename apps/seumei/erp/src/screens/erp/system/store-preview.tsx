'use client'

import { ArrowLeft, Lock, Monitor, Paintbrush, Smartphone } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { StoreMode } from '@/domain/store/presets'
import { storePublicUrl } from '@/domain/store/presets'
import { SAMPLE_CATALOGS } from '@/domain/store/samples'
import { STORE_TEMPLATES } from '@/domain/store/templates'
import { useErpActions } from '@/mocks/store'
import { LinkButton, ModuleGate } from '@/screens/erp/common/helpers'
import { useExperience } from '@/screens/suite/experience'
import { Storefront } from '@/screens/erp/store-studio/storefront/storefront'
import { PublicLinkButton } from '@/screens/erp/store-studio/public-link-button'
import { type CatalogSource, useStoreData } from '@/screens/erp/store-studio/use-store-data'
import { useStoreStudio } from '@/screens/erp/store-studio/use-store-studio'
import { PageHeader, PageLayout } from '@matriz/blocks'
import { Badge, SegmentedControl, Select } from '@matriz/primitives'
import { cn } from '@matriz/react-utils'

export function StorePreviewScreen() {
  return (
    <ModuleGate module="store">
      <PreviewInner />
    </ModuleGate>
  )
}

/** Private, full-journey preview of the Store Studio draft (or the last local publication). */
function PreviewInner() {
  const actions = useErpActions()
  const { snapshot } = useExperience()
  const studio = useStoreStudio()
  const [device, setDevice] = useState<'mobile' | 'desktop'>('mobile')
  const [version, setVersion] = useState<'draft' | 'published'>('draft')
  const [mode, setMode] = useState<StoreMode>(studio.draft.colorMode.default)
  const [source, setSource] = useState<CatalogSource>('erp')
  // Opening the preview completes the Início task; runs once per visit.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => actions.markStorePreviewed(), [])
  const config = version === 'published' && studio.published ? studio.published : studio.draft
  const data = useStoreData(config, source)
  const store = snapshot.store

  return (
    <PageLayout width="full">
      <PageHeader
        title="Prévia da loja"
        description="Só você vê esta página. Teste a jornada completa: produto, sacola, cupom, revisão e mensagem do WhatsApp. Nada é cobrado nem enviado sozinho."
        meta={
          <>
            <Badge tone="warning" icon={<Lock aria-hidden="true" />}>
              Privada
            </Badge>
            <span className="font-mono text-xs text-muted-foreground">{storePublicUrl(store.storeSlug, store.addressSettings.subdomainEnabled)}</span>
          </>
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <LinkButton href="/erp/store" variant="ghost" icon={<ArrowLeft aria-hidden="true" />}>
              Loja
            </LinkButton>
            <LinkButton href="?loja=editar" variant="secondary" icon={<Paintbrush aria-hidden="true" />}>
              Editar no Studio
            </LinkButton>
            <PublicLinkButton key={`${version}-${source}`} slug={store.storeSlug || 'sua-loja'} config={config} catalog={data.catalog} info={data.info} />
          </div>
        }
      />
      <div className="flex flex-wrap items-end gap-3">
        <SegmentedControl label="Dispositivo" value={device} onValueChange={setDevice} options={[{ value: 'mobile', label: 'Celular', icon: <Smartphone aria-hidden="true" /> }, { value: 'desktop', label: 'Computador', icon: <Monitor aria-hidden="true" /> }]} />
        <SegmentedControl label="Versão" value={version} onValueChange={setVersion} options={[{ value: 'draft', label: 'Rascunho' }, ...(studio.published ? [{ value: 'published' as const, label: 'Publicada' }] : [])]} />
        <SegmentedControl label="Modo de cor" value={mode} onValueChange={setMode} options={[{ value: 'light', label: 'Claro' }, { value: 'dark', label: 'Escuro' }]} />
        <Select
          aria-label="Produtos da prévia"
          value={source}
          onChange={(e) => setSource(e.target.value as CatalogSource)}
          options={[{ label: 'Catálogo do ERP', options: [{ value: 'erp', label: 'Seus produtos' }] }, { label: 'Exemplos', options: Object.values(SAMPLE_CATALOGS).map((c) => ({ value: c.id, label: c.label })) }]}
          className="w-60"
        />
        <p className="pb-2 text-sm text-muted-foreground">{`${STORE_TEMPLATES[config.templateId].label}`}</p>
      </div>
      <div className="flex justify-center rounded-3xl bg-sunken/70 p-4 sm:p-8">
        <div className={cn('relative w-full overflow-hidden bg-background shadow-elev-3 transition-[max-width] duration-500 ease-out motion-reduce:transition-none', device === 'mobile' ? 'h-[780px] max-w-[390px] rounded-[2.25rem] border-[10px] border-foreground' : 'h-[780px] max-w-6xl rounded-2xl border border-border')}>
          <Storefront key={`${version}-${source}-${config.templateId}`} config={config} catalog={data.catalog} info={data.info} device={device} mode={mode} erp={data.erp} />
        </div>
      </div>
    </PageLayout>
  )
}
