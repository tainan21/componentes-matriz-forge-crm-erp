'use client'

import { ArrowRight, FileClock, FileDown, FileUp, Tags, Users } from 'lucide-react'
import { fmtDateTime } from '@/formatters'
import { derive } from '@/mocks/selectors'
import { useErp } from '@/mocks/store'
import type { ImportJob } from '@/mocks/types'
import { PageHeader, PageLayout, Panel } from '@matriz/blocks'
import { Badge } from '@matriz/primitives'
import { MzLink } from '@matriz/react-utils'
import { EmptyState } from '@matriz/ui'

const ENTITY: Record<ImportJob['entity'], string> = { products: 'Produtos', customers: 'Clientes', stock_history: 'Histórico de estoque', ingredients: 'Ingredientes' }
const STATUS: Record<ImportJob['status'], { label: string; tone: 'success' | 'warning' | 'danger' | 'info' }> = {
  completed: { label: 'Concluída', tone: 'success' },
  partial: { label: 'Parcial', tone: 'warning' },
  failed: { label: 'Falhou', tone: 'danger' },
  running: { label: 'Processando', tone: 'info' },
}

const ENTRIES = [
  { href: '/erp/products/import', title: 'Importar produtos', description: 'Cardápio de uma planilha, com prévia de duplicados por SKU.', icon: <Tags aria-hidden="true" /> },
  { href: '/erp/customers/import', title: 'Importar clientes', description: 'Contatos antigos. Consentimento só entra se estiver explícito na planilha.', icon: <Users aria-hidden="true" /> },
  { href: '/erp/stock-history', title: 'Histórico de estoque', description: 'Movimentações do sistema anterior, para melhorar as previsões.', icon: <FileClock aria-hidden="true" /> },
  { href: '/erp/products/export', title: 'Exportar produtos', description: 'CSV com uma linha por variante, pronto para Excel.', icon: <FileDown aria-hidden="true" /> },
]

export function ImportsScreen() {
  const state = useErp()
  const d = derive(state)
  return (
    <PageLayout>
      <PageHeader title="Importações e exportações" description="Traga seus dados de planilhas e leve-os de volta quando quiser. Toda importação mostra prévia antes de gravar." />
      <ul className="grid gap-4 sm:grid-cols-2">
        {ENTRIES.map((e) => (
          <li key={e.href}>
            <MzLink href={e.href} className="group flex h-full items-start gap-4 rounded-2xl border border-border bg-card p-5 shadow-elev-1 transition-[transform,border-color] hover:-translate-y-0.5 hover:border-foreground/30">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl border-2 border-border-strong bg-primary text-primary-foreground [&_svg]:size-5">{e.icon}</span>
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="flex items-center gap-2 font-display text-lg font-semibold">
                  {e.title}
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
                <span className="text-sm leading-relaxed text-muted-foreground">{e.description}</span>
              </span>
            </MzLink>
          </li>
        ))}
      </ul>
      <Panel title="Histórico de importações" flush>
        {state.imports.length === 0 ? (
          <div className="p-5">
            <EmptyState icon={<FileUp aria-hidden="true" />} title="Nenhuma importação ainda" />
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {state.imports.map((j) => (
              <li key={j.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{j.fileName}</p>
                  <p className="text-xs text-muted-foreground">
                    {ENTITY[j.entity]} · {fmtDateTime(j.at)} · {d.memberName.get(j.actorId)}
                  </p>
                </div>
                <p className="tabular text-sm">
                  <span className="text-success">{j.accepted} aceitas</span>
                  {j.skipped > 0 && <span className="text-muted-foreground"> · {j.skipped} ignoradas</span>}
                  {j.rejected > 0 && <span className="text-destructive"> · {j.rejected} com erro</span>}
                </p>
                <Badge tone={STATUS[j.status].tone}>{STATUS[j.status].label}</Badge>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </PageLayout>
  )
}
