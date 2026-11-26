'use client'

import { ArrowRight, Compass, Flag, LayoutDashboard, PackageX, Receipt, ChefHat, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { greeting, money, pluralize } from '@/formatters'
import { derive, operationalQueue, periodRange, periodStats } from '@/mocks/selectors'
import { useErp } from '@/mocks/store'
import { useExperience } from '@/screens/suite/experience'
import { ConfirmDialog, PageLayout, Panel } from '@matriz/blocks'
import { SmartInsights } from '@/screens/erp/ai/insights'
import { TodayQueueList, useTodayActions } from '@/screens/suite/today-queue'
import { Badge, Button } from '@matriz/primitives'
import { ProgressRing, TaskRow } from '@matriz/product-ui/seumei-erp'
import { MzLink } from '@matriz/react-utils'

function HomeTodayQueue() {
  const items = useTodayActions()
  return (
    <Panel title="Fila do dia" description="A próxima melhor ação, do CRM e do ERP." actions={<MzLink href="/crm/today" className="text-sm font-semibold underline-offset-4 hover:underline">Ver tudo</MzLink>}>
      <TodayQueueList items={items} limit={4} />
    </Panel>
  )
}

export function HomeScreen() {
  const state = useErp()
  const { snapshot, experience, home, phase, startTour, setHomeRetired, busy } = useExperience()
  const [confirmEnd, setConfirmEnd] = useState(false)
  const me = state.members.find((m) => m.id === state.currentMemberId)
  const firstName = me?.name.split(' ')[0] ?? ''
  const nextTask = home.tasks.find((t) => !t.done)
  const { stepsDone, steps: stepsTotal } = home
  // One invitation at a time: while the first-entry popover is up, the list does not repeat it.
  const inviting = phase === 'prompt'

  const d = derive(state)
  const q = operationalQueue(state)
  const today = periodStats(state, periodRange('today').keys)
  const critical = d.ingredients.filter((i) => i.status !== 'ok')

  if (home.retired) {
    return (
      <PageLayout width="narrow">
        <Panel title="O Início já se despediu" description="Você concluiu os primeiros passos. O Dashboard é sua página principal agora.">
          <MzLink href="/erp/dashboard" className="inline-flex items-center gap-2 text-sm font-semibold underline-offset-4 hover:underline">
            Ir para o Dashboard <ArrowRight className="size-4" aria-hidden="true" />
          </MzLink>
        </Panel>
      </PageLayout>
    )
  }

  return (
    <PageLayout>
      <section aria-labelledby="home-title" className="relative overflow-hidden rounded-3xl border-2 border-border-strong bg-card shadow-hard" data-tour="home-progress">
        <div className="pointer-events-none absolute -right-16 -top-16 size-64 rounded-full bg-primary/25 blur-2xl" aria-hidden="true" />
        <div className="relative flex flex-col gap-8 p-6 md:flex-row md:items-center md:justify-between md:p-8">
          <div className="flex max-w-xl flex-col gap-3">
            <Badge tone="brand" icon={<Sparkles aria-hidden="true" />} size="md" className="self-start">
              Primeiros passos
            </Badge>
            <h1 id="home-title" className="text-balance font-display text-3xl font-bold leading-[1.05] tracking-tight md:text-5xl">
              {greeting()}, {firstName}. Vamos deixar a {snapshot.company.name} no ponto.
            </h1>
            <p className="text-pretty text-[15px] leading-relaxed text-muted-foreground">
              Cada passo usa dados de verdade do seu ERP de demonstração. Quando você concluir o tour e as tarefas, esta página se despede e o Dashboard assume.
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              {nextTask ? (
                <MzLink
                  href={nextTask.href}
                  className="inline-flex h-11 items-center gap-2 rounded-full border-2 border-border-strong bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-hard transition-transform hover:-translate-y-px"
                >
                  Próximo: {nextTask.cta}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </MzLink>
              ) : null}
            </div>
          </div>
          <div className="flex items-center gap-5">
            <ProgressRing value={home.progress} size={148} stroke={12} label="Progresso dos primeiros passos">
              <span className="tabular font-display text-4xl font-bold leading-none">{Math.round(home.progress * 100)}%</span>
              <span className="mt-1 text-xs text-muted-foreground">
                {stepsDone} de {stepsTotal}
              </span>
            </ProgressRing>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Panel
          title="Primeiros passos"
          description={`${pluralize(stepsTotal - stepsDone, 'passo restante', 'passos restantes')}. Eles se completam sozinhos quando você faz a ação no sistema.`}
          actions={<Badge tone={stepsDone === stepsTotal ? 'success' : 'neutral'}>{`${stepsDone}/${stepsTotal}`}</Badge>}
        >
          <ol className="flex flex-col gap-2">
            <li
              className={
                home.tourDone
                  ? 'flex items-center gap-4 rounded-2xl bg-sunken/70 p-4'
                  : 'flex flex-wrap items-center gap-4 rounded-2xl border border-dashed border-border-strong/50 bg-card p-4'
              }
            >
              <span className={home.tourDone ? 'flex size-8 items-center justify-center rounded-full bg-success text-background' : 'flex size-8 items-center justify-center rounded-full bg-muted'}>
                <Compass className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className={home.tourDone ? 'font-medium text-muted-foreground line-through decoration-foreground/30' : 'font-medium'}>Fazer o tour do sistema</p>
                {!home.tourDone && (
                  <p className="text-sm text-muted-foreground">
                    {inviting ? 'O convite está no canto da tela.' : snapshot.experience.training.status === 'SKIPPED' ? 'Você pulou o tour. Ele conta para concluir o Início.' : 'Um minuto, feito para como seu sistema foi montado.'}
                  </p>
                )}
              </div>
              {!home.tourDone && !inviting && (
                <Button size="sm" variant="ink" onClick={startTour}>
                  Começar
                </Button>
              )}
            </li>
            {home.tasks.map((t, idx) => (
              <TaskRow
                key={t.id}
                index={idx + 1}
                title={t.title}
                body={t.id === home.firstOperation && !t.done ? `Primeira operação. ${t.body}` : t.body}
                href={t.href}
                cta={t.cta}
                minutes={t.minutes}
                done={t.done}
                highlight={t.id === nextTask?.id}
              />
            ))}
          </ol>
        </Panel>

        <div className="flex flex-col gap-6">
          <HomeTodayQueue />
          <Panel title="Agora na operação" description="Dados demonstrativos, atualizados localmente.">
            <ul className="flex flex-col divide-y divide-border">
              {experience.has('sales.orders') && <MiniRow icon={<Receipt aria-hidden="true" />} label="Vendas confirmadas hoje" value={money(today.salesCents)} href="/erp/orders" />}
              {experience.has('sales.orders') && (
                <MiniRow icon={<ChefHat aria-hidden="true" />} label="Pedidos na fila" value={String(q.pending.length + q.preparing.length)} href={experience.has('food.kitchen') ? '/erp/kitchen' : '/erp/orders'} />
              )}
              {experience.has('stock.inventory') && (
                <MiniRow icon={<PackageX aria-hidden="true" />} label="Itens abaixo do limite" value={String(critical.length)} href="/erp/stock" tone={critical.length ? 'danger' : undefined} />
              )}
              {!experience.has('sales.orders') && !experience.has('stock.inventory') && (
                <li className="py-3 text-sm leading-relaxed text-muted-foreground">Os números da operação aparecem aqui quando você ativar Pedidos ou Estoque.</li>
              )}
            </ul>
            <MzLink href="/erp/dashboard" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold underline-offset-4 hover:underline">
              <LayoutDashboard className="size-4" aria-hidden="true" />
              Abrir o Dashboard
            </MzLink>
          </Panel>

          <SmartInsights />

          <Panel title="Quando você terminar" className="bg-sunken/60">
            <ul className="flex flex-col gap-3 text-sm leading-relaxed">
              <li className="flex gap-2.5">
                <Flag className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>O Início sai do menu e o endereço principal passa a abrir o Dashboard.</span>
              </li>
              <li className="flex gap-2.5">
                <LayoutDashboard className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>O Dashboard mostra as métricas que você escolher. É a única tela personalizável.</span>
              </li>
              <li className="flex gap-2.5">
                <Sparkles className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>Pode reativar o Início em Configurações. O que foi feito continua feito.</span>
              </li>
            </ul>
            <Button variant="link" size="sm" className="mt-4 text-muted-foreground" onClick={() => setConfirmEnd(true)}>
              Já conheço o sistema, encerrar o Início
            </Button>
          </Panel>
        </div>
      </div>

      <ConfirmDialog
        open={confirmEnd}
        onOpenChange={setConfirmEnd}
        title="Encerrar o Início agora?"
        consequences={[
          `${pluralize(home.total - home.done, 'tarefa pendente deixa', 'tarefas pendentes deixam')} de aparecer.`,
          'O Dashboard vira sua página principal.',
          'Você pode reativar o Início em Configurações → Experiência.',
        ]}
        confirmLabel="Encerrar Início"
        loading={busy}
        onConfirm={() => {
          setConfirmEnd(false)
          setHomeRetired(true)
        }}
      />
    </PageLayout>
  )
}

function MiniRow({ icon, label, value, href, tone }: { icon: React.ReactNode; label: string; value: string; href: string; tone?: 'danger' }) {
  return (
    <li>
      <MzLink href={href} className="flex items-center gap-3 py-2.5 transition-colors hover:text-foreground [&_svg]:size-4">
        <span className="flex size-8 items-center justify-center rounded-lg bg-muted">{icon}</span>
        <span className="flex-1 text-sm text-muted-foreground">{label}</span>
        <span className={tone === 'danger' ? 'tabular font-display text-lg font-bold text-destructive' : 'tabular font-display text-lg font-bold'}>{value}</span>
      </MzLink>
    </li>
  )
}
