'use client'

import { useState } from 'react'
import { money } from '@/formatters'
import { Callout, Panel } from '@matriz/blocks'
import { Badge, Button, Checkbox, Input, Kbd, Skeleton, Switch } from '@matriz/primitives'
import { ORDER_STATUS, PriorityTag, SimulationTag, VocabBadge } from '@matriz/product-ui/seumei-erp'
import { ProvenanceBadge, StatCard, statGridClass } from '@matriz/ui'

const GROUPS: { title: string; tokens: string[] }[] = [
  { title: 'Superfícies', tokens: ['background', 'card', 'popover', 'sunken', 'muted', 'secondary', 'accent', 'sidebar'] },
  { title: 'Texto e linhas', tokens: ['foreground', 'muted-foreground', 'border', 'border-strong', 'input', 'ring'] },
  { title: 'Ação', tokens: ['primary', 'primary-strong', 'primary-foreground'] },
  { title: 'Estados', tokens: ['success', 'warning', 'destructive', 'info', 'simulation'] },
  { title: 'Dados', tokens: ['chart-1', 'chart-2', 'chart-3', 'chart-4', 'chart-5', 'chart-6'] },
]

/** Reference for integrators: the real MatrizLib components with the theme in use. Read-only by design. */
export function DesignSystemPanel() {
  const [demoOn, setDemoOn] = useState(true)
  return (
    <div className="flex flex-col gap-6">
      <Callout tone="info" title="Tokens são do código, não da interface">
        Esta página mostra o contrato que todo tema cumpre. Ninguém edita CSS por aqui: as preferências guardam só o identificador do tema, o modo e a densidade.
      </Callout>
      <Panel title="Tokens semânticos" description="Cada tema declara todos, no claro e no escuro.">
        <div className="flex flex-col gap-5">
          {GROUPS.map((g) => (
            <div key={g.title} className="flex flex-col gap-2">
              <p className="text-sm font-semibold">{g.title}</p>
              <ul className="flex flex-wrap gap-3">
                {g.tokens.map((t) => (
                  <li key={t} className="flex w-20 flex-col items-center gap-1">
                    <span className="size-12 rounded-xl border border-border-strong/30" style={{ background: `var(--${t})` }} aria-hidden="true" />
                    <span className="text-center font-mono text-[10px] text-muted-foreground">{t}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div className="grid gap-4 md:grid-cols-3">
            <div className="flex flex-col gap-2 rounded-xl border border-border p-4">
              <p className="text-sm font-semibold">Tipografia</p>
              <p className="font-display text-3xl font-bold leading-tight">Título 1.842</p>
              <p className="text-sm leading-relaxed">Texto de apoio legível em 14px ou mais.</p>
              <p className="tabular text-sm">R$ 1.234,56 · 08:45 · 12 un</p>
            </div>
            <div className="flex flex-col gap-2 rounded-xl border border-border p-4">
              <p className="text-sm font-semibold">Forma e profundidade</p>
              <div className="flex items-end gap-3">
                <span className="size-12 rounded-sm border border-border bg-card" aria-hidden="true" />
                <span className="size-12 rounded-lg border border-border bg-card shadow-elev-2" aria-hidden="true" />
                <span className="size-12 rounded-2xl border-2 border-border-strong bg-card shadow-hard" aria-hidden="true" />
              </div>
              <p className="font-mono text-[10px] text-muted-foreground">--radius · --elev-1..3 · --hard-shadow</p>
            </div>
            <div className="flex flex-col gap-2 rounded-xl border border-border p-4">
              <p className="text-sm font-semibold">Movimento</p>
              <p className="text-sm text-muted-foreground">Durações por tema (--dur-quick, --dur-base). Zeradas quando o aparelho ou a pessoa pede menos movimento.</p>
              <Button variant="secondary" size="sm" className="self-start transition-transform duration-[var(--dur-base)] ease-[var(--ease-out)] hover:-translate-y-1">
                Passe o mouse
              </Button>
            </div>
          </div>
        </div>
      </Panel>
      <Panel title="Componentes ao vivo" description="Os componentes reais da MatrizLib com o tema em uso.">
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary">Primário</Button>
            <Button variant="ink">Tinta</Button>
            <Button variant="secondary">Secundário</Button>
            <Button variant="ghost">Fantasma</Button>
            <Button variant="danger">Perigo</Button>
            <Button variant="primary" loading>
              Salvando
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(['pending', 'confirmed', 'preparing', 'ready', 'completed', 'canceled'] as const).map((st) => (
              <VocabBadge key={st} meta={ORDER_STATUS[st]} />
            ))}
            <SimulationTag />
            <PriorityTag />
            {(['confirmed', 'estimate', 'forecast', 'pending', 'simulation'] as const).map((k) => (
              <ProvenanceBadge key={k} kind={k} />
            ))}
          </div>
          <div className={statGridClass()}>
            <StatCard label="Vendas hoje" value={money(184250)} delta={12.4} provenance="confirmed" />
            <StatCard label="Atenção" value="3" tone="attention" footer={<span>tom de atenção</span>} />
            <StatCard label="Destaque" value={money(52100)} tone="ink" footer={<span>tom tinta</span>} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input placeholder="Campo de texto" aria-label="Exemplo de campo" />
            <div className="flex flex-wrap items-center gap-6">
              <Switch checked={demoOn} onCheckedChange={setDemoOn} aria-label="Exemplo de chave" />
              <Checkbox checked onCheckedChange={() => {}} label="Caixa marcada" />
              <span className="flex items-center gap-1 text-sm">
                Atalho <Kbd>⌘</Kbd>
                <Kbd>K</Kbd>
              </span>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Skeleton className="h-16" />
            <div className="flex items-center gap-2 rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">Estado vazio: nada por aqui ainda.</div>
            <div className="flex items-center gap-2">
              <Badge tone="danger">Erro</Badge>
              <Badge tone="success">Sucesso</Badge>
              <Badge tone="warning">Atenção</Badge>
            </div>
          </div>
          <Callout tone="info" title="Callout informativo">
            Mensagens contextuais usam ícone, título e tom — nunca só cor.
          </Callout>
        </div>
      </Panel>
    </div>
  )
}
