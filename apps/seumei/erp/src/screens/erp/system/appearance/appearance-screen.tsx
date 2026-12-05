'use client'

import { Building2, Lock, Monitor, Moon, RotateCcw, Smartphone, Store, Sun, UserRound } from 'lucide-react'
import { type ReactNode, type SetStateAction, useState } from 'react'
import { type AppearanceLook, type AppearancePolicy, type LookSource, allowedThemeIds, resolveLook, sanitizePolicy } from '@/domain/theme/policy'
import { useErp } from '@/mocks/store'
import { LinkButton } from '@/screens/erp/common/helpers'
import { useAppearance } from '@/screens/suite/appearance'
import { useExperience } from '@/screens/suite/experience'
import { Callout, PageHeader, PageLayout, Panel, SaveBar, Tabs, useToast } from '@matriz/blocks'
import { Badge, Button, Checkbox, SegmentedControl, Switch } from '@matriz/primitives'
import { MzLink } from '@matriz/react-utils'
import { useUrlTab } from '@/screens/erp/common/use-url-tab'
import { LookTabs } from '@/screens/erp/settings/look-tabs'
import { type ColorMode, findTheme } from '@matriz/themes'
import { DesignSystemPanel } from './design-system-panel'
import { GrammarLab } from './grammar-lab'
import { LookPreview, type PreviewLook } from './look-preview'
import { SuggestionsPanel } from './suggestions'
import { ThemeAllowList, ThemeGallery, traitsLabel } from './theme-gallery'

type Tab = 'me' | 'company' | 'grammar' | 'suggest' | 'system'
const TABS: readonly Tab[] = ['me', 'company', 'grammar', 'suggest', 'system']

const MODE_OPTIONS: { value: ColorMode; label: string; icon: ReactNode }[] = [
  { value: 'light', label: 'Claro', icon: <Sun aria-hidden="true" /> },
  { value: 'dark', label: 'Escuro', icon: <Moon aria-hidden="true" /> },
  { value: 'system', label: 'Sistema', icon: <Monitor aria-hidden="true" /> },
]
const MODE_LABEL: Record<ColorMode, string> = { light: 'Claro', dark: 'Escuro', system: 'Sistema' }
const DENSITY_LABEL = { standard: 'Confortável', compact: 'Compacta' }
const themeLabel = (id: string) => findTheme('seumei', id)?.label ?? id

function SourceChip({ source }: { source: LookSource }) {
  return source === 'personal' ? (
    <Badge tone="neutral" icon={<UserRound aria-hidden="true" />}>
      Sua escolha
    </Badge>
  ) : (
    <Badge tone="info" icon={<Building2 aria-hidden="true" />}>
      {source === 'company' ? 'Da empresa' : 'Padrão SeuMei'}
    </Badge>
  )
}

function PreviewAside({ title, status, look, compareWith, children }: { title: string; status: ReactNode; look: PreviewLook; compareWith?: PreviewLook | null; children?: ReactNode }) {
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop')
  const [compare, setCompare] = useState(false)
  return (
    <aside className="flex flex-col gap-3 xl:sticky xl:top-20 xl:self-start" aria-label={title}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-base font-semibold">{title}</h2>
        {status}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SegmentedControl
          size="sm"
          label="Dispositivo da prévia"
          value={device}
          onValueChange={setDevice}
          options={[
            { value: 'desktop', label: 'Computador', icon: <Monitor aria-hidden="true" /> },
            { value: 'mobile', label: 'Celular', icon: <Smartphone aria-hidden="true" /> },
          ]}
        />
        {compareWith && <Switch size="sm" checked={compare} onCheckedChange={setCompare} label="Comparar com o atual" />}
      </div>
      {compare && compareWith ? (
        <div className="grid gap-3">
          <p className="text-xs font-semibold text-muted-foreground">Atual · {themeLabel(compareWith.theme)}</p>
          <LookPreview look={compareWith} device={device} />
          <p className="text-xs font-semibold text-muted-foreground">Nova · {themeLabel(look.theme)}</p>
          <LookPreview look={look} device={device} />
        </div>
      ) : (
        <LookPreview look={look} device={device} />
      )}
      {children}
    </aside>
  )
}

/**
 * A draft is stored as the fields the person changed, layered over the live value. Anything
 * changed elsewhere meanwhile (topbar toggle, ⌘K, another tab) flows in instead of being
 * silently reverted by a stale copy when they press "Aplicar".
 */
function useLiveDraft<T extends object>(live: T): [T, (next: SetStateAction<T>) => void, () => void] {
  const [patch, setPatch] = useState<Partial<T>>({})
  const draft = { ...live, ...patch }
  const set = (next: SetStateAction<T>) => {
    const value = typeof next === 'function' ? (next as (c: T) => T)(draft) : next
    const diff: Partial<T> = {}
    for (const k of Object.keys(value) as (keyof T)[]) if (value[k] !== live[k]) diff[k] = value[k]
    setPatch(diff)
  }
  return [draft, set, () => setPatch({})]
}

/* ------------------------------ Para você ------------------------------ */

/**
 * Personal choices apply instantly: they affect only this person and are one click from undo.
 * (The company default keeps the explicit preview → apply flow because it changes everyone's ERP.)
 */
function PersonalTab() {
  const ap = useAppearance()
  const logoUrl = useExperience().snapshot.company.brand.logo?.url ?? null
  const { toast } = useToast()
  const { mine, policy, company } = ap
  const look = mine.look
  const allowed = allowedThemeIds(policy)
  const set = <K extends keyof AppearanceLook>(k: K, v: AppearanceLook[K]) => {
    if (look[k] === v) return
    const before = ap.personalOf(ap.memberId)
    ap.setPersonal({ ...(before ?? {}), [k]: v })
    const what = k === 'theme' ? `Tema ${themeLabel(v as string)}` : k === 'colorMode' ? `Modo ${MODE_LABEL[v as ColorMode].toLowerCase()}` : k === 'layout' ? `Densidade ${DENSITY_LABEL[v as 'standard' | 'compact'].toLowerCase()}` : v === 'reduced' ? 'Animações reduzidas' : 'Animações do aparelho'
    toast({ title: `${what} aplicado`, description: 'Só para você nesta empresa.', tone: 'success', action: { label: 'Desfazer', onClick: () => ap.setPersonal(before) } })
  }

  return (
    <>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="flex flex-col gap-6">
          <Panel
            title="Sua aparência nesta empresa"
            description="Vale só para você. Ninguém mais da equipe é afetado e a configuração da empresa continua igual."
            actions={
              mine.hasPersonal && (
                <Button
                  size="sm"
                  variant="ghost"
                  icon={<RotateCcw aria-hidden="true" />}
                  onClick={() => {
                    ap.setPersonal(null)
                    toast({ title: 'Você voltou ao padrão da empresa', description: 'Quando a empresa mudar o padrão, você acompanha automaticamente.', tone: 'success' })
                  }}
                >
                  Restaurar padrão da empresa
                </Button>
              )
            }
          >
            <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {(
                [
                  ['Tema', themeLabel(mine.look.theme), mine.source.theme],
                  ['Modo', MODE_LABEL[mine.look.colorMode], mine.source.colorMode],
                  ['Densidade', DENSITY_LABEL[mine.look.layout], mine.source.layout],
                  ['Animações', mine.look.motion === 'reduced' ? 'Reduzidas' : 'Do aparelho', mine.source.motion],
                ] as const
              ).map(([k, v, src]) => (
                <div key={k} className="flex flex-col gap-1.5 rounded-xl border border-border p-3">
                  <dt className="text-xs text-muted-foreground">{k}</dt>
                  <dd className="flex flex-col items-start gap-1.5">
                    <span className="font-semibold">{v}</span>
                    <SourceChip source={src} />
                  </dd>
                </div>
              ))}
            </dl>
            {mine.conflicts.length > 0 && (
              <Callout tone="warning" title="Algumas escolhas suas voltaram ao padrão" className="mt-4">
                <ul className="list-disc pl-4">
                  {mine.conflicts.map((c) => (
                    <li key={c.field}>{c.reason}</li>
                  ))}
                </ul>
              </Callout>
            )}
          </Panel>

          {policy.allowPersonal ? (
            <>
              <Panel title="Tema" description={`${allowed.length} tema(s) liberado(s) pela empresa. Clique para aplicar na hora — dá para desfazer.`}>
                <ThemeGallery legend="Seu tema" value={look.theme} onChange={(id) => set('theme', id)} allowed={allowed} badges={{ current: look.theme, company: company.theme }} brand={{ logoUrl }} />
              </Panel>
              <div className="grid gap-6 lg:grid-cols-2">
                <Panel title="Modo de cor" description="“Sistema” acompanha o seu aparelho.">
                  <SegmentedControl label="Modo de cor" value={look.colorMode} onValueChange={(m) => set('colorMode', m)} options={MODE_OPTIONS.filter((o) => policy.allowedModes.includes(o.value))} />
                </Panel>
                <Panel title="Densidade" description={policy.allowDensity ? 'Compacta mostra mais linhas por tela.' : 'A empresa definiu a densidade para todos.'}>
                  <SegmentedControl
                    label="Densidade"
                    value={look.layout}
                    onValueChange={(v) => policy.allowDensity && set('layout', v)}
                    options={[
                      { value: 'standard', label: 'Confortável' },
                      { value: 'compact', label: 'Compacta' },
                    ].filter((o) => policy.allowDensity || o.value === company.layout) as { value: 'standard' | 'compact'; label: string }[]}
                  />
                </Panel>
              </div>
            </>
          ) : (
            <Callout tone="info" title="A empresa usa uma aparência única" icon={<Lock aria-hidden="true" />}>
              O administrador definiu {themeLabel(company.theme)} ({MODE_LABEL[company.colorMode].toLowerCase()}) para toda a equipe. Você ainda pode reduzir as animações abaixo.
            </Callout>
          )}
          <Panel title="Acessibilidade" description="Sempre disponível, mesmo quando a aparência é única para a empresa.">
            <Switch checked={look.motion === 'reduced'} onCheckedChange={(v) => set('motion', v ? 'reduced' : 'system')} label="Reduzir animações" description="Desliga transições e efeitos de movimento no ERP. Se o seu aparelho já pede menos movimento, isso é respeitado automaticamente." />
          </Panel>
        </div>
        <PreviewAside title="Em uso agora" status={<Badge tone="success">Aplicado</Badge>} look={look}>
          <p className="text-xs text-muted-foreground">{findTheme('seumei', look.theme)?.usage}</p>
          <p className="text-xs text-muted-foreground">A loja pública tem identidade própria (Editor da loja) e não muda por aqui.</p>
        </PreviewAside>
      </div>
    </>
  )
}

/* ------------------------------ Empresa ------------------------------ */

function CompanyTab({ look, setLook, clearLook, policy, setPolicy }: { look: AppearanceLook; setLook: (l: AppearanceLook) => void; clearLook: () => void; policy: AppearancePolicy; setPolicy: (p: AppearancePolicy) => void }) {
  const ap = useAppearance()
  const state = useErp()
  const logoUrl = useExperience().snapshot.company.brand.logo?.url ?? null
  const { toast } = useToast()
  const [viewAs, setViewAs] = useState<string | null>(null)
  const savedPolicy = ap.policy
  const lookDirty = look.theme !== ap.company.theme || look.colorMode !== ap.company.colorMode || look.layout !== ap.company.layout
  const nextPolicy = sanitizePolicy(policy, look)
  const policyDirty = JSON.stringify({ ...nextPolicy, updatedAt: null, updatedBy: null }) !== JSON.stringify({ ...savedPolicy, updatedAt: null, updatedBy: null })
  const dirty = lookDirty || policyDirty
  const allowedList = nextPolicy.allowedThemes ?? allowedThemeIds({ ...nextPolicy, allowedThemes: null })
  const members = state.members.filter((m) => m.status !== 'suspended')
  const impact = members.map((m) => ({ m, after: resolveLook({ company: look, policy: nextPolicy, personal: ap.personalOf(m.id) }) }))
  const losing = impact.filter((x) => x.after.conflicts.length > 0 && ap.resolveFor(x.m.id).conflicts.length === 0)
  const viewing = viewAs ? impact.find((x) => x.m.id === viewAs) : null

  if (!ap.canManage)
    return (
      <Callout tone="info" title="Só administradores alteram o padrão da empresa" icon={<Lock aria-hidden="true" />}>
        Padrão atual: {themeLabel(ap.company.theme)} · {MODE_LABEL[ap.company.colorMode]} · {DENSITY_LABEL[ap.company.layout]}.
      </Callout>
    )

  return (
    <>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="flex flex-col gap-6">
          <Panel title="Padrão da empresa" description="Quem não personalizou herda este padrão. Quem personalizou mantém a própria escolha enquanto ela continuar liberada.">
            <ThemeGallery legend="Tema padrão da empresa" value={look.theme} onChange={(id) => setLook({ ...look, theme: id })} badges={{ company: ap.company.theme }} brand={{ logoUrl }} />
          </Panel>
          <div className="grid gap-6 lg:grid-cols-2">
            <Panel title="Modo padrão">
              <SegmentedControl label="Modo padrão da empresa" value={look.colorMode} onValueChange={(m) => setLook({ ...look, colorMode: m })} options={MODE_OPTIONS} />
            </Panel>
            <Panel title="Densidade padrão">
              <SegmentedControl
                label="Densidade padrão da empresa"
                value={look.layout}
                onValueChange={(v) => setLook({ ...look, layout: v })}
                options={[
                  { value: 'standard', label: 'Confortável' },
                  { value: 'compact', label: 'Compacta' },
                ]}
              />
            </Panel>
          </div>
          <Panel title="O que a equipe pode escolher" description="Reduza as opções para manter uma identidade de trabalho consistente, ou deixe cada pessoa ajustar o seu ERP.">
            <div className="flex flex-col gap-5">
              <Switch checked={policy.allowPersonal} onCheckedChange={(v) => setPolicy({ ...policy, allowPersonal: v })} label="Permitir aparência pessoal" description="Desligado: todos usam o padrão da empresa. Reduzir animações continua disponível para cada pessoa." />
              {policy.allowPersonal && (
                <>
                  <Switch checked={policy.allowDensity} onCheckedChange={(v) => setPolicy({ ...policy, allowDensity: v })} label="Permitir escolher a densidade" />
                  <fieldset className="flex flex-col gap-2">
                    <legend className="text-sm font-medium">Modos de cor oferecidos</legend>
                    <div className="flex flex-wrap gap-5">
                      {MODE_OPTIONS.map((o) => (
                        <Checkbox
                          key={o.value}
                          label={o.label}
                          checked={nextPolicy.allowedModes.includes(o.value)}
                          disabled={o.value === look.colorMode}
                          onCheckedChange={(on) => setPolicy({ ...policy, allowedModes: on ? [...policy.allowedModes, o.value] : policy.allowedModes.filter((m) => m !== o.value) })}
                        />
                      ))}
                    </div>
                    <p className="text-xs text-muted-foreground">O modo padrão fica sempre disponível.</p>
                  </fieldset>
                  <div className="flex flex-col gap-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-medium">Temas liberados · {allowedList.length}</p>
                      <Switch size="sm" checked={policy.allowedThemes === null} onCheckedChange={(v) => setPolicy({ ...policy, allowedThemes: v ? null : allowedList })} label="Liberar toda a biblioteca (inclui novos temas oficiais)" />
                    </div>
                    {policy.allowedThemes !== null && <ThemeAllowList value={allowedList} locked={look.theme} onChange={(ids) => setPolicy({ ...policy, allowedThemes: ids })} />}
                  </div>
                </>
              )}
            </div>
          </Panel>
          <Panel title="Equipe" description="Como cada pessoa vê o ERP com as opções acima. Use “Ver prévia” para conferir.">
            {losing.length > 0 && (
              <Callout tone="warning" className="mb-4" title={`${losing.length} pessoa(s) voltarão ao padrão`}>
                Elas escolheram algo que deixa de ser oferecido e serão avisadas ao entrar.
              </Callout>
            )}
            <ul className="flex flex-col divide-y divide-border">
              {impact.map(({ m, after }) => (
                <li key={m.id} className="flex flex-wrap items-center gap-3 py-3">
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">
                      {m.name}
                      {m.id === ap.memberId && <span className="text-muted-foreground"> (você)</span>}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {themeLabel(after.look.theme)} · {MODE_LABEL[after.look.colorMode]} · {DENSITY_LABEL[after.look.layout]}
                    </span>
                  </span>
                  {after.hasPersonal ? <Badge tone="neutral">Personalizou</Badge> : <Badge tone="info">Herda o padrão</Badge>}
                  {after.conflicts.length > 0 && <Badge tone="warning">Volta ao padrão</Badge>}
                  <Button size="xs" variant={viewAs === m.id ? 'ink' : 'ghost'} onClick={() => setViewAs(viewAs === m.id ? null : m.id)} aria-pressed={viewAs === m.id}>
                    Ver prévia
                  </Button>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
        <PreviewAside
          title={viewing ? `Como ${viewing.m.name.split(' ')[0]} verá` : 'Prévia do padrão'}
          status={dirty ? <Badge tone="warning">Não aplicado</Badge> : <Badge tone="success">Em uso</Badge>}
          look={viewing ? viewing.after.look : look}
          compareWith={lookDirty && !viewing ? ap.company : null}
        >
          <p className="text-xs text-muted-foreground">{viewing ? 'Prévia de demonstração: nada muda para essa pessoa até você aplicar.' : traitsLabel(findTheme('seumei', look.theme)!)}</p>
        </PreviewAside>
      </div>
      <SaveBar
        dirty={dirty}
        message="Padrão e opções da empresa alterados só na prévia"
        saveLabel="Aplicar para a empresa"
        saving={ap.busy}
        onDiscard={() => {
          clearLook()
        }}
        onSave={() => {
          if (lookDirty) ap.saveCompany(look)
          if (policyDirty) ap.setPolicy(nextPolicy)
          clearLook()
          toast({ title: 'Aparência da empresa atualizada', description: 'Quem herda o padrão já vê a mudança. Preferências pessoais permitidas foram mantidas.', tone: 'success' })
        }}
      />
    </>
  )
}

/* ------------------------------ Screen ------------------------------ */

export function DesignScreen() {
  const ap = useAppearance()
  const { snapshot } = useExperience()
  const { toast } = useToast()
  const [tab, setTab] = useUrlTab<Tab>('aba', TABS, 'me')
  const [companyLook, setCompanyLook, clearCompanyLook] = useLiveDraft<AppearanceLook>(ap.company)
  const [policyDraft, setPolicyDraft] = useState<AppearancePolicy | null>(null)
  const policy = policyDraft ?? ap.policy
  const setPolicy = (p: AppearancePolicy) => setPolicyDraft(p)

  return (
    <PageLayout width="wide">
      <PageHeader
        eyebrow={
          <div className="flex flex-col gap-3">
            <MzLink href="/erp/settings" className="text-sm text-muted-foreground underline-offset-4 hover:underline">Configurações</MzLink>
            <LookTabs active="/erp/settings/appearance" />
          </div>
        }
        title="Aparência"
        description="Temas completos — cor, tipografia, forma e movimento — no claro e no escuro. O que é só seu aplica na hora; o padrão da empresa tem prévia e confirmação."
        actions={
          <LinkButton href="?loja=editar" variant="ghost" icon={<Store aria-hidden="true" />}>
            Aparência da loja
          </LinkButton>
        }
        tabs={
          <Tabs
            label="Aparência"
            value={tab}
            onValueChange={setTab}
            items={[
              { value: 'me', label: 'Para você' },
              { value: 'company', label: 'Empresa' },
              { value: 'grammar', label: 'Gramática' },
              { value: 'suggest', label: 'Sugestões' },
              { value: 'system', label: 'Design system' },
            ]}
          />
        }
      />
      {tab === 'me' && <PersonalTab />}
      {tab === 'company' && (
        <CompanyTab
          look={companyLook}
          setLook={setCompanyLook}
          clearLook={() => {
            clearCompanyLook()
            setPolicyDraft(null)
          }}
          policy={policy}
          setPolicy={setPolicy}
        />
      )}
      {tab === 'grammar' && <GrammarLab />}
      {tab === 'suggest' && (
        <SuggestionsPanel
          niche={snapshot.setup.businessNiche}
          businessType={snapshot.setup.businessType}
          logoUrl={snapshot.company.brand.logo?.url ?? null}
          targets={[
            ...(ap.policy.allowPersonal && allowedThemeIds(ap.policy).length > 1
              ? [
                  {
                    label: 'Usar em mim',
                    run: (id: string) => {
                      if (!allowedThemeIds(ap.policy).includes(id)) return
                      const before = ap.personalOf(ap.memberId)
                      ap.setPersonal({ ...(before ?? {}), theme: id })
                      setTab('me')
                      toast({ title: `Tema ${themeLabel(id)} aplicado`, description: 'Só para você nesta empresa.', tone: 'success', action: { label: 'Desfazer', onClick: () => ap.setPersonal(before) } })
                    },
                  },
                ]
              : []),
            ...(ap.canManage
              ? [
                  {
                    label: 'Ver como padrão da empresa',
                    run: (id: string) => {
                      setCompanyLook((l) => ({ ...l, theme: id }))
                      setTab('company')
                    },
                  },
                ]
              : []),
          ]}
        />
      )}
      {tab === 'system' && <DesignSystemPanel />}
    </PageLayout>
  )
}
