'use client'

import { Building, Check, GitBranch, Layers, Plus, ShieldCheck, Store } from 'lucide-react'
import { useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { PLANS } from '@/domain/billing/plans'
import { listWorkspaces } from '@/domain/company/workspaces'
import { useErp } from '@/mocks/store'
import { useExperience } from '@/screens/erp/shell/experience'
import { SettingsFrame } from '@/screens/erp/system/settings-screen'
import { Callout, Panel, useToast } from '@matriz/blocks'
import { Badge, Button, Field, Input, SegmentedControl } from '@matriz/primitives'
import { ROLE } from '@matriz/product-ui/seumei-erp'
import { cn } from '@matriz/react-utils'

type Kind = 'unidade' | 'empresa'

const SHARED: Record<Kind, { title: string; items: string[] }> = {
  unidade: { title: 'Uma filial compartilha com a matriz', items: ['Catálogo e preços (com ajuste por unidade)', 'Clientes e programa de fidelidade', 'Equipe, com permissão por unidade', 'Relatórios consolidados'] },
  empresa: { title: 'Outra empresa é totalmente separada', items: ['CNPJ, plano e cobrança próprios', 'Catálogo, estoque e clientes isolados', 'Loja online própria', 'Você troca entre elas pelo topo do menu'] },
}

export function CompaniesScreen() {
  const params = useSearchParams()
  const { snapshot } = useExperience()
  const state = useErp()
  const { toast } = useToast()
  const [kind, setKind] = useState<Kind>(params.get('nova') === 'empresa' ? 'empresa' : 'unidade')
  const [name, setName] = useState('')
  const me = state.members.find((m) => m.id === state.currentMemberId)
  const workspaces = listWorkspaces({
    id: snapshot.company.id,
    name: snapshot.company.name,
    logoUrl: snapshot.company.brand.logo?.url ?? null,
    plan: PLANS[snapshot.activation.effectivePlanId].name,
    role: me ? (ROLE[me.role]?.label ?? me.role) : 'Dono',
    city: snapshot.setup.localization.city ?? null,
  })

  return (
    <SettingsFrame active="companies" title="Empresas e unidades" description="Uma conta, vários negócios. Filiais compartilham catálogo e clientes; empresas diferentes ficam isoladas.">
      <Callout tone="simulation" title="Prévia da conta multiempresa">
        A troca real entre empresas chega com a integração de contas. Aqui você já vê como vai funcionar; as entradas marcadas como Exemplo não mudam nada.
      </Callout>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <Panel title="Nesta conta" description="Você troca pelo topo do menu lateral ou com ⌘⇧O.">
          <ul className="flex flex-col gap-2" data-stagger>
            {workspaces.map((w) => (
              <li key={w.id} data-surface="tile" className={cn('flex flex-wrap items-center gap-3 rounded-xl border p-3', w.current ? 'border-border-strong' : 'border-border')}>
                <span className={cn('flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-xl font-display font-extrabold', w.current ? 'border-2 border-border-strong bg-primary text-primary-foreground' : 'border border-border bg-sunken')}>
                  {w.logoUrl ? <img src={w.logoUrl} alt="" className="size-full object-contain" /> : w.initials}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="flex flex-wrap items-center gap-2 font-semibold">
                    {w.name}
                    {w.kind === 'unit' ? <Badge tone="neutral" icon={<GitBranch aria-hidden="true" />}>Filial</Badge> : <Badge tone="neutral" icon={<Building aria-hidden="true" />}>Empresa</Badge>}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {w.role} · {w.detail}
                  </span>
                </span>
                {w.current ? (
                  <Badge tone="success" icon={<Check aria-hidden="true" />}>
                    Você está aqui
                  </Badge>
                ) : (
                  <Badge tone="simulation">Exemplo</Badge>
                )}
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Adicionar" description="Escolha o que você está abrindo.">
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault()
              toast({ tone: 'info', title: 'Pedido registrado (demonstração)', description: `${kind === 'unidade' ? 'A unidade' : 'A empresa'} “${name.trim()}” será criada quando a conta multiempresa estiver ativa.` })
              setName('')
            }}
          >
            <SegmentedControl
              label="Tipo"
              value={kind}
              onValueChange={setKind}
              options={[
                { value: 'unidade', label: 'Filial', icon: <Store aria-hidden="true" /> },
                { value: 'empresa', label: 'Outra empresa', icon: <Layers aria-hidden="true" /> },
              ]}
            />
            <Field label={kind === 'unidade' ? 'Nome da unidade' : 'Nome da empresa'}>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={kind === 'unidade' ? 'Ex.: Unidade Centro' : 'Ex.: Ateliê da Rua 7'} required maxLength={80} />
            </Field>
            <div className="flex flex-col gap-2 rounded-xl bg-sunken p-3">
              <p className="flex items-center gap-2 text-sm font-semibold">
                <ShieldCheck className="size-4" aria-hidden="true" />
                {SHARED[kind].title}
              </p>
              <ul className="list-disc pl-5 text-sm text-muted-foreground">
                {SHARED[kind].items.map((i) => (
                  <li key={i}>{i}</li>
                ))}
              </ul>
            </div>
            <Button type="submit" variant="primary" icon={<Plus aria-hidden="true" />} disabled={!name.trim()}>
              {kind === 'unidade' ? 'Adicionar filial' : 'Criar empresa'}
            </Button>
          </form>
        </Panel>
      </div>
    </SettingsFrame>
  )
}
