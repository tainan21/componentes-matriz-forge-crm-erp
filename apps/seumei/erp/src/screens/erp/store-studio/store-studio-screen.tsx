'use client'

import { ArrowLeft, Eye, Hand, Monitor, MousePointerClick, Redo2, Rocket, Smartphone, Undo2, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { type PageId, type StoreExperienceConfig, type StorePage, enforceRules, experienceFromTemplate, switchTemplate } from '@/domain/store/experience'
import { STORE_THEME_LIBRARY, type StoreMode } from '@/domain/store/presets'
import { SAMPLE_CATALOGS } from '@/domain/store/samples'
import { SECTION_DEFS, type StoreSection } from '@/domain/store/sections'
import { STORE_TEMPLATES, type TemplateId, recommendTemplates } from '@/domain/store/templates'
import { fmtDateTime } from '@/formatters'
import { useErp } from '@/mocks/store'
import { LinkButton, ModuleGate } from '@/screens/erp/common/helpers'
import { useExperience } from '@/screens/erp/shell/experience'
import { Callout, ConfirmDialog, PageHeader, PageLayout, Tabs, useToast } from '@matriz/blocks'
import { Badge, Button, SegmentedControl, Select } from '@matriz/primitives'
import { cn } from '@matriz/react-utils'
import { parseBrandThemeId } from '@matriz/themes'
import { useUrlTab } from '@/screens/erp/common/use-url-tab'
import { CommercePanel } from './editor/commerce-panel'
import { NavPanel } from './editor/nav-panel'
import { PropertiesPanel } from './editor/properties-panel'
import { StructurePanel } from './editor/structure-panel'
import { TemplatePanel } from './editor/template-panel'
import { ThemePanel } from './editor/theme-panel'
import { Storefront } from './storefront/storefront'
import { type CatalogSource, useStoreData } from './use-store-data'
import { useStoreStudio } from './use-store-studio'

type Panel = 'template' | 'visual' | 'pages' | 'menu' | 'commerce'
const PANELS: Panel[] = ['template', 'visual', 'pages', 'menu', 'commerce']

/** `embedded`: rendered inside the full-screen studio panel, which owns the title and Save/Discard. */
export function StoreStudioScreen({ embedded = false }: { embedded?: boolean }) {
  return (
    <ModuleGate module="store">
      <StudioInner embedded={embedded} />
    </ModuleGate>
  )
}

function StudioInner({ embedded }: { embedded: boolean }) {
  const studio = useStoreStudio()
  const config = studio.draft
  const state = useErp()
  const { snapshot } = useExperience()
  const { toast } = useToast()
  const [panel, setPanel] = useUrlTab<Panel>('painel', PANELS, 'pages')
  const [pageId, setPageId] = useState<PageId>('home')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [device, setDevice] = useState<'mobile' | 'desktop'>('mobile')
  const [mode, setMode] = useState<StoreMode>(config.colorMode.default)
  const [interaction, setInteraction] = useState<'select' | 'interact'>('select')
  const [source, setSource] = useState<CatalogSource>('erp')
  const [preview, setPreview] = useState<TemplateId | null>(null)
  const [past, setPast] = useState<StoreExperienceConfig[]>([])
  const [future, setFuture] = useState<StoreExperienceConfig[]>([])
  const [publishOpen, setPublishOpen] = useState(false)

  const previewConfig = useMemo(() => (preview ? experienceFromTemplate(preview) : null), [preview])
  const shown = previewConfig ?? config
  const effectiveSource: CatalogSource = preview ? STORE_TEMPLATES[preview].sample : source
  const data = useStoreData(shown, effectiveSource)
  const recommendations = recommendTemplates({ niche: snapshot.setup.businessNiche, businessType: snapshot.setup.businessType, operationModes: snapshot.setup.operationModes })
  const page = config.pages.find((p) => p.id === pageId) as StorePage
  const selected = page.sections.find((s) => s.id === selectedId) ?? null

  /** Consecutive edits to the same section within 1s (typing) collapse into one undo step. */
  const lastEdit = useRef<{ key: string; at: number } | null>(null)
  const commit = (next: StoreExperienceConfig, coalesceKey?: string) => {
    const now = performance.now()
    const merge = coalesceKey && lastEdit.current?.key === coalesceKey && now - lastEdit.current.at < 1000
    lastEdit.current = coalesceKey ? { key: coalesceKey, at: now } : null
    if (!merge) setPast((p) => [...p.slice(-39), config])
    setFuture([])
    studio.saveDraft(next)
  }
  const undo = () => {
    const prev = past[past.length - 1]
    if (!prev) return
    setPast((p) => p.slice(0, -1))
    setFuture((f) => [config, ...f])
    studio.saveDraft(prev)
  }
  const redo = () => {
    const next = future[0]
    if (!next) return
    setFuture((f) => f.slice(1))
    setPast((p) => [...p, config])
    studio.saveDraft(next)
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (t && (t.closest('input, textarea, select, [contenteditable]') || t.closest('[data-store-root]'))) return
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) redo()
        else undo()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const updatePage = (id: PageId, fn: (p: StorePage) => StorePage, coalesceKey?: string) =>
    commit(
      {
        ...config,
        pages: config.pages.map((p) => {
          if (p.id !== id) return p
          const n = fn(p)
          return { ...n, sections: enforceRules(n.sections, id) }
        }),
      },
      coalesceKey,
    )
  const updateSection = (s: StoreSection) => updatePage(pageId, (p) => ({ ...p, sections: p.sections.map((x) => (x.id === s.id ? s : x)) }), `section:${s.id}`)
  const notify = (title: string, tone?: 'danger') => toast({ title, tone: tone === 'danger' ? 'warning' : 'success' })

  const erpEmpty = data.erpCatalog.products.length === 0
  const theme = STORE_THEME_LIBRARY[config.themeId]
  const companyBrand = parseBrandThemeId(snapshot.setup.appearance.theme)?.seed ?? null
  const template = STORE_TEMPLATES[config.templateId]
  const sampleId = template.sample

  return (
    <PageLayout width="full">
      {!embedded && (
      <PageHeader
        title="Editor da loja"
        description="Monte o catálogo da loja: modelo por segmento, visual, componentes e a jornada até o pedido no WhatsApp."
        meta={
          <>
            <Badge tone={studio.hasUnpublished ? 'warning' : 'success'} size="md">
              {studio.hasUnpublished ? 'Rascunho com alterações' : 'Tudo publicado'}
            </Badge>
            <span className="text-xs text-muted-foreground">
              {config.updatedAt ? `Salvo automaticamente · ${fmtDateTime(config.updatedAt)}` : 'Rascunho inicial'}
              {studio.publishedAt && ` · publicado ${fmtDateTime(studio.publishedAt)}`}
            </span>
          </>
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <LinkButton href="/erp/store/preview" variant="secondary" icon={<Eye aria-hidden="true" />}>
              Prévia completa
            </LinkButton>
            <Button variant="primary" icon={<Rocket aria-hidden="true" />} disabled={!studio.hasUnpublished} onClick={() => setPublishOpen(true)}>
              Publicar
            </Button>
          </div>
        }
      />
      )}

      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-card p-2">
        <Button size="icon-sm" variant="ghost" onClick={undo} disabled={!past.length} aria-label="Desfazer (Ctrl+Z)">
          <Undo2 aria-hidden="true" />
        </Button>
        <Button size="icon-sm" variant="ghost" onClick={redo} disabled={!future.length} aria-label="Refazer (Ctrl+Shift+Z)">
          <Redo2 aria-hidden="true" />
        </Button>
        <span className="mx-1 h-6 w-px bg-border" aria-hidden="true" />
        <SegmentedControl label="Dispositivo" size="sm" value={device} onValueChange={setDevice} options={[{ value: 'mobile', label: 'Celular', icon: <Smartphone className="size-3.5" aria-hidden="true" /> }, { value: 'desktop', label: 'Computador', icon: <Monitor className="size-3.5" aria-hidden="true" /> }]} />
        <SegmentedControl label="Modo de cor da prévia" size="sm" value={mode} onValueChange={setMode} options={[{ value: 'light', label: 'Claro' }, { value: 'dark', label: 'Escuro' }]} />
        <SegmentedControl label="Clique na prévia" size="sm" value={interaction} onValueChange={setInteraction} options={[{ value: 'select', label: 'Editar', icon: <MousePointerClick className="size-3.5" aria-hidden="true" /> }, { value: 'interact', label: 'Testar compra', icon: <Hand className="size-3.5" aria-hidden="true" /> }]} />
        <label className="ml-auto flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">Produtos</span>
          <Select
            size="sm"
            value={source}
            onChange={(e) => setSource(e.target.value as CatalogSource)}
            options={[
              { label: 'Catálogo do ERP', options: [{ value: 'erp', label: `Seus produtos (${data.erpCatalog.products.length})` }] },
              { label: 'Exemplos por segmento', options: Object.values(SAMPLE_CATALOGS).map((c) => ({ value: c.id, label: c.label })) },
            ]}
            className="w-56"
          />
        </label>
      </div>

      {erpEmpty && source === 'erp' && (
        <Callout tone="info" title="Nenhum produto publicado na loja ainda">
          Ative produtos no canal Online no Catálogo do ERP, ou veja o modelo com os produtos de exemplo do segmento.{' '}
          <Button size="xs" variant="link" onClick={() => setSource(sampleId)}>
            Usar exemplo
          </Button>
        </Callout>
      )}
      {source !== 'erp' && !preview && (
        <Callout tone="simulation" title="Produtos de exemplo">
          {`Você está vendo “${SAMPLE_CATALOGS[source].label}”. Nomes e preços são fictícios e não viram pedidos no ERP.`}
        </Callout>
      )}

      <div className="grid gap-4 lg:grid-cols-[22rem_minmax(0,1fr)] 2xl:grid-cols-[22rem_minmax(0,1fr)_20rem]">
        <aside className="flex min-w-0 flex-col gap-3 rounded-2xl border border-border bg-card p-3 lg:max-h-[calc(100dvh-10rem)] lg:overflow-y-auto" aria-label="Configurações da loja">
          {selected && (
            <div className="flex flex-col gap-3 2xl:hidden">
              <Button size="sm" variant="ghost" className="w-fit" icon={<ArrowLeft aria-hidden="true" />} onClick={() => setSelectedId(null)}>
                Voltar para Páginas
              </Button>
              <PropertiesPanel key={selected.id} section={selected} page={page} config={config} catalog={data.catalog} onChange={updateSection} />
            </div>
          )}
          <div className={cn('flex flex-col gap-3', selected && 'hidden 2xl:flex')}>
          <Tabs
            label="Painéis do Studio"
            className="[&>button]:flex-1 [&>button]:justify-center [&>button]:px-1"
            value={panel}
            onValueChange={setPanel}
            items={[
              { value: 'pages', label: 'Páginas' },
              { value: 'template', label: 'Modelo' },
              { value: 'visual', label: 'Visual' },
              { value: 'menu', label: 'Menu' },
              { value: 'commerce', label: 'Pedido' },
            ]}
          />
          {panel === 'template' && (
            <TemplatePanel
              config={config}
              recommendations={recommendations}
              exploringSample={source === 'erp' ? null : source}
              onExplore={(id) => {
                if (id === config.templateId) {
                  setPreview(null)
                  setSource(STORE_TEMPLATES[id].sample)
                } else setPreview(id)
              }}
              onApply={(id, keep) => {
                commit(switchTemplate(config, id, keep))
                setPreview(null)
                setSelectedId(null)
                setPageId('home')
                notify(`Modelo ${STORE_TEMPLATES[id].label} aplicado. Use Desfazer se quiser voltar.`)
              }}
            />
          )}
          {panel === 'visual' && (
            <ThemePanel
              config={config}
              onTheme={(themeId) => commit({ ...config, themeId })}
              onMode={(m) => {
                setMode(m)
                commit({ ...config, colorMode: { ...config.colorMode, default: m } })
              }}
              onToggle={(v) => commit({ ...config, colorMode: { ...config.colorMode, visitorToggle: v } })}
              onBrand={(hex) => commit({ ...config, brandAccent: hex })}
              companyBrand={companyBrand}
            />
          )}
          {panel === 'pages' && (
            <StructurePanel
              config={config}
              pageId={pageId}
              setPageId={setPageId}
              selectedId={selectedId}
              select={setSelectedId}
              updatePage={updatePage}
              notify={notify}
              saveFavorite={(s) => {
                const name = `${SECTION_DEFS[s.kind].label}${(s.props as { title?: string }).title ? ` · ${(s.props as { title?: string }).title}` : ''}`.slice(0, 40)
                commit({ ...config, favorites: [...config.favorites.slice(-11), { id: `fav-${Date.now().toString(36)}`, name, section: structuredClone(s) }] })
                notify('Salvo em Meus componentes.')
              }}
              removeFavorite={(id) => commit({ ...config, favorites: config.favorites.filter((f) => f.id !== id) })}
            />
          )}
          {panel === 'menu' && <NavPanel config={config} onChange={commit} />}
          {panel === 'commerce' && <CommercePanel config={config} ops={state.store} onChange={(c) => commit(c)} />}
          </div>
        </aside>

        <div className="flex min-w-0 flex-col gap-3">
          {preview && (
            <div className="flex flex-wrap items-center gap-3 rounded-2xl border-2 border-border-strong bg-primary/10 p-3">
              <p className="min-w-0 flex-1 text-sm">
                <span className="font-semibold">{`Pré-visualizando ${STORE_TEMPLATES[preview].label}`}</span>
                <span className="text-muted-foreground">{` com produtos de exemplo e o visual ${STORE_THEME_LIBRARY[STORE_TEMPLATES[preview].preset].label}. Nada foi alterado.`}</span>
              </p>
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  commit(switchTemplate(config, preview, false))
                  setPreview(null)
                  setSelectedId(null)
                  setPageId('home')
                  notify(`Modelo ${STORE_TEMPLATES[preview].label} aplicado.`)
                }}
              >
                Usar este modelo
              </Button>
              <Button size="sm" variant="ghost" icon={<X aria-hidden="true" />} onClick={() => setPreview(null)}>
                Fechar
              </Button>
            </div>
          )}
          <div className="flex justify-center rounded-3xl bg-sunken/70 p-3 sm:p-6">
            <div
              className={cn(
                'relative w-full overflow-hidden bg-background shadow-elev-3 transition-[max-width] duration-500 ease-out motion-reduce:transition-none',
                device === 'mobile' ? 'h-[760px] max-w-[390px] rounded-[2.25rem] border-[10px] border-foreground' : 'h-[760px] max-w-[1200px] rounded-2xl border border-border',
              )}
            >
              <Storefront
                key={`${preview ?? config.templateId}-${pageId}-${effectiveSource}`}
                config={shown}
                catalog={data.catalog}
                info={data.info}
                device={device}
                page={preview ? 'home' : pageId}
                mode={mode}
                erp={data.erp}
                editor={preview ? null : { selectedId, onSelect: (id) => { setSelectedId(id); setPanel('pages') }, selecting: interaction === 'select' }}
              />
            </div>
          </div>
          <p className="text-center text-xs text-muted-foreground">
            {interaction === 'select' ? 'Clique em uma parte da loja para editar. Troque para “Testar compra” para fazer o pedido de ponta a ponta.' : 'Modo teste: a sacola, cupons e o pedido funcionam como para o cliente. Nada é cobrado nem enviado sozinho.'}
            {` · ${template.label} · ${theme.label}`}
          </p>
        </div>

        <aside className="hidden min-w-0 flex-col gap-3 rounded-2xl border border-border bg-card p-4 2xl:flex 2xl:max-h-[calc(100dvh-10rem)] 2xl:overflow-y-auto" aria-label="Propriedades">
          {selected ? (
            <>
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Propriedades</p>
                <Button size="icon-xs" variant="ghost" onClick={() => setSelectedId(null)} aria-label="Fechar propriedades">
                  <X aria-hidden="true" />
                </Button>
              </div>
              <PropertiesPanel key={selected.id} section={selected} page={page} config={config} catalog={data.catalog} onChange={updateSection} />
            </>
          ) : (
            <div className="flex flex-col gap-2 py-6 text-center">
              <MousePointerClick className="mx-auto size-6 text-muted-foreground" aria-hidden="true" />
              <p className="font-medium">Nada selecionado</p>
              <p className="text-sm text-muted-foreground">Clique em um componente na prévia ou na lista de Páginas para editar textos, cards, botões e ações.</p>
            </div>
          )}
        </aside>
      </div>

      <ConfirmDialog
        open={publishOpen}
        onOpenChange={setPublishOpen}
        title="Publicar esta versão da loja?"
        description="Nesta versão de demonstração, publicar guarda um retrato do rascunho neste navegador. A publicação real (domínio, cache e histórico de versões) chega com a integração."
        consequences={[`Modelo ${template.label} com o visual ${theme.label}`, `${config.pages.filter((p) => p.enabled).length} página(s) ativa(s)`, 'O rascunho continua editável depois']}
        confirmLabel="Publicar"
        onConfirm={() => {
          studio.publish()
          setPublishOpen(false)
          notify('Versão publicada (demonstração).')
        }}
      />
    </PageLayout>
  )
}
