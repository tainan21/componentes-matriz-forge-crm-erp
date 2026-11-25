'use client'

import { ArrowUp, Check, ChevronDown, History, Lock, MessageSquarePlus, RotateCcw, Sparkles, Trash2, X } from 'lucide-react'
import { type KeyboardEvent, useEffect, useRef, useState } from 'react'
import { AI_MAX_PROMPT, type AiConversation, type AiMessage, type AiResult, sanitizeConversations } from '@/domain/ai/contracts'
import { insightsFrom, simulate, titleFrom } from '@/domain/ai/simulator'
import { capabilitiesOf } from '@/domain/erp/permissions'
import { useErp, useErpActions } from '@/mocks/store'
import { useCrmActions } from '@/mocks/crm-store'
import { useExperience } from '@/screens/erp/shell/experience'
import { Drawer, useToast } from '@matriz/blocks'
import { Badge, Button, buttonVariants } from '@matriz/primitives'
import { cn, MzLink } from '@matriz/react-utils'
import { InsightList } from './insight-list'
import { useAiData } from './use-ai-data'

const SUGGESTIONS = ['Como foram as vendas da semana?', 'O que está acabando no estoque?', 'Tem conta vencendo?', 'Clientes sumidos para reativar']

const uid = (p: string) => `${p}_${Math.random().toString(36).slice(2, 10)}`
const THINK_MS = 900

export function AssistantPanel({ open, onOpenChange, request }: { open: boolean; onOpenChange: (o: boolean) => void; request: { prompt: string; seq: number } | null }) {
  const state = useErp()
  const { experience } = useExperience()
  const status = experience.moduleStatus('ai-assistant')
  const active = status.state === 'active'

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      width="lg"
      bodyClassName="flex min-h-0 flex-1 flex-col overflow-y-auto"
      eyebrow={
        <span className="flex items-center gap-2 normal-case tracking-normal">
          <Sparkles className="size-3.5 text-primary" aria-hidden="true" />
          <span className="uppercase tracking-[0.16em]">Adicional</span>
          <Badge tone="neutral">Simulação local</Badge>
        </span>
      }
      title="Assistente SeuMei"
      description={active ? 'Pergunte sobre vendas, estoque, contas e clientes. Respostas calculadas aqui, com os dados de demonstração.' : undefined}
    >
      {active ? <Conversation key={state.currentMemberId} request={request} /> : <Restricted state={status.state} />}
    </Drawer>
  )
}

function Restricted({ state }: { state: string }) {
  const erp = useErp()
  const actions = useErpActions()
  const { toast } = useToast()
  const me = erp.members.find((m) => m.id === erp.currentMemberId)
  const canManage = me ? capabilitiesOf(me).has('settings.manage') : false
  const notEntitled = state === 'not-entitled'
  return (
    <div className="flex flex-col gap-5 p-5">
      <div className="flex flex-col items-start gap-3 rounded-2xl border border-border bg-card p-5">
        <span className="flex size-11 items-center justify-center rounded-xl bg-primary/15 text-foreground">
          <Lock className="size-5" aria-hidden="true" />
        </span>
        <h3 className="font-display text-lg font-semibold">{notEntitled ? 'O assistente é um adicional' : 'O assistente está desligado'}</h3>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {notEntitled
            ? 'Ele responde perguntas sobre o seu negócio, mostra as etapas que seguiu e pede confirmação antes de criar qualquer coisa. Nesta demonstração você pode simular a contratação, sem cobrança.'
            : 'O adicional está contratado, mas o módulo foi desligado em Configurações → Módulos.'}
        </p>
        <ul className="flex flex-col gap-1.5 text-sm">
          {['Respostas com etapas e contexto visíveis', 'Tabelas e indicadores prontos', 'Confirmação antes de agir', 'Histórico de conversas por pessoa'].map((f) => (
            <li key={f} className="flex items-center gap-2">
              <Check className="size-4 text-success" aria-hidden="true" />
              {f}
            </li>
          ))}
        </ul>
        {canManage ? (
          notEntitled ? (
            <Button
              variant="primary"
              icon={<Sparkles aria-hidden="true" />}
              onClick={() => {
                actions.updateSettings({ addons: [...(erp.settings.addons ?? []), 'addon.ai'] }, 'Simulou contratação de adicional')
                toast({ title: 'Assistente ativado (simulação)', description: 'Nenhuma cobrança acontece.', tone: 'success' })
              }}
            >
              Simular contratação
            </Button>
          ) : (
            <MzLink href="/erp/settings/modules" className={buttonVariants({ variant: 'primary' })}>
              Abrir Módulos
            </MzLink>
          )
        ) : (
          <p className="text-sm text-muted-foreground">Peça a quem administra a empresa para ativar.</p>
        )}
      </div>
    </div>
  )
}

function Conversation({ request }: { request: { prompt: string; seq: number } | null }) {
  const state = useErp()
  const actions = useErpActions()
  const crmActions = useCrmActions()
  const data = useAiData()
  const { toast } = useToast()
  const history = sanitizeConversations(state.aiConversations?.[state.currentMemberId])
  const [currentId, setCurrentId] = useState<string | null>(null)
  const [showHistory, setShowHistory] = useState(false)
  const [draft, setDraft] = useState('')
  const [thinking, setThinking] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const handled = useRef(0)
  const current = history.find((c) => c.id === currentId) ?? null

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: 'smooth' })
  }, [current?.messages.length, thinking])

  const ask = (raw: string, base: AiConversation | null = current) => {
    const prompt = raw.trim()
    if (!prompt) return setError('Escreva uma pergunta.')
    if (prompt.length > AI_MAX_PROMPT) return setError(`Use até ${AI_MAX_PROMPT} caracteres.`)
    if (thinking) return
    setError(null)
    setDraft('')
    const at = new Date().toISOString()
    const userMsg: AiMessage = { id: uid('msg'), role: 'user', text: prompt, at }
    const conv: AiConversation = base
      ? { ...base, updatedAt: at, messages: [...base.messages, userMsg].slice(-60) }
      : { id: uid('conv'), title: titleFrom(prompt), createdAt: at, updatedAt: at, messages: [userMsg] }
    actions.saveAiConversation(conv)
    setCurrentId(conv.id)
    setShowHistory(false)
    setThinking(prompt)
    window.setTimeout(() => {
      let reply: AiMessage
      try {
        const r = simulate(prompt, data)
        reply = { id: uid('msg'), role: 'assistant', text: r.text, at: new Date().toISOString(), run: r.run }
      } catch {
        reply = { id: uid('msg'), role: 'assistant', text: '', at: new Date().toISOString(), error: 'Não consegui concluir esta resposta.' }
      }
      actions.saveAiConversation({ ...conv, updatedAt: reply.at, messages: [...conv.messages, reply].slice(-60) })
      setThinking(null)
      input.current?.focus()
    }, THINK_MS)
  }

  // A prompt sent from elsewhere (insight card, ⌘K) starts a fresh conversation once.
  useEffect(() => {
    if (!request || request.seq === handled.current) return
    handled.current = request.seq
    ask(request.prompt, null)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs only when a new request arrives
  }, [request])

  const decide = (msg: AiMessage, approved: boolean) => {
    if (!current || !msg.run?.approval) return
    const approval = msg.run.approval
    if (approved && approval.tool === 'crm.createTask') {
      const due = tomorrowAtTen()
      // Tasks belong to the CRM app. Without it, the ERP keeps the legacy list (migrated once on install).
      for (const [customerId, name] of Object.entries(approval.payload)) {
        const task = { customerId, title: `Reativar ${name}`, dueAt: due.toISOString(), assigneeId: state.currentMemberId }
        if (crmActions) crmActions.addTask(task)
        else actions.createTask(task)
      }
      toast({ title: 'Tarefas criadas', description: crmActions ? 'Estão no SeuMei CRM, para amanhã às 10h.' : 'Serão levadas ao SeuMei CRM quando ele for instalado.', tone: 'success' })
    }
    actions.saveAiConversation({
      ...current,
      messages: current.messages.map((m) => (m.id === msg.id && m.run?.approval ? { ...m, run: { ...m.run, approval: { ...m.run.approval, status: approved ? 'approved' : 'rejected' } } } : m)),
    })
  }

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== 'Enter' || e.shiftKey) return
    if (e.nativeEvent.isComposing || e.keyCode === 229) return
    e.preventDefault()
    ask(draft)
  }

  const insights = insightsFrom(data)

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-border px-5 py-2">
        <Button size="sm" variant="ghost" icon={<History aria-hidden="true" />} aria-expanded={showHistory} onClick={() => setShowHistory((s) => !s)}>
          Histórico {history.length > 0 && <span className="tabular-nums text-muted-foreground">{history.length}</span>}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          icon={<MessageSquarePlus aria-hidden="true" />}
          onClick={() => {
            setCurrentId(null)
            setShowHistory(false)
            input.current?.focus()
          }}
        >
          Nova conversa
        </Button>
      </div>

      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto px-5 py-4" aria-live="polite" aria-busy={Boolean(thinking)}>
        {showHistory ? (
          <HistoryList
            items={history}
            currentId={currentId}
            onPick={(id) => {
              setCurrentId(id)
              setShowHistory(false)
            }}
            onDelete={(id) => {
              actions.deleteAiConversation(id)
              if (id === currentId) setCurrentId(null)
            }}
          />
        ) : !current ? (
          <div className="flex flex-col gap-5">
            {insights.length > 0 && (
              <section aria-labelledby="ai-signals" className="flex flex-col gap-2">
                <h3 id="ai-signals" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Sinais de hoje
                </h3>
                <InsightList insights={insights} onAsk={(p) => ask(p, null)} compact />
              </section>
            )}
            <section aria-labelledby="ai-try" className="flex flex-col gap-2">
              <h3 id="ai-try" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Experimente perguntar
              </h3>
              <div className="flex flex-wrap gap-2">
                {SUGGESTIONS.map((s) => (
                  <button key={s} type="button" onClick={() => ask(s, null)} className="rounded-full border border-border bg-card px-3 py-1.5 text-sm transition-colors hover:border-foreground/30 hover:bg-accent focus-visible:outline-2 focus-visible:outline-primary">
                    {s}
                  </button>
                ))}
              </div>
            </section>
          </div>
        ) : (
          <ol className="flex flex-col gap-5">
            {current.messages.map((m) => (
              <li key={m.id}>{m.role === 'user' ? <UserBubble text={m.text} /> : <AssistantMessage msg={m} onDecide={(ok) => decide(m, ok)} onFollowUp={(p) => ask(p)} onRetry={() => ask(current.messages.findLast((x) => x.role === 'user')?.text ?? '')} />}</li>
            ))}
            {thinking && (
              <li>
                <Thinking />
              </li>
            )}
          </ol>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          ask(draft)
        }}
        className="border-t border-border p-4"
      >
        <label htmlFor="ai-prompt" className="sr-only">
          Pergunta para o assistente
        </label>
        <div className={cn('flex items-end gap-2 rounded-2xl border bg-card p-2 transition-colors focus-within:border-foreground/40', error ? 'border-destructive' : 'border-input')}>
          <textarea
            id="ai-prompt"
            ref={input}
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value)
              setError(null)
            }}
            onKeyDown={onKey}
            rows={1}
            maxLength={AI_MAX_PROMPT + 50}
            placeholder="Pergunte sobre o seu negócio…"
            aria-invalid={Boolean(error)}
            aria-describedby="ai-hint"
            className="max-h-32 min-h-10 flex-1 resize-none bg-transparent px-2 py-2 text-sm outline-none [field-sizing:content]"
          />
          <Button type="submit" variant="primary" size="icon" aria-label="Enviar pergunta" disabled={Boolean(thinking) || !draft.trim()}>
            <ArrowUp aria-hidden="true" />
          </Button>
        </div>
        <p id="ai-hint" className={cn('mt-2 text-xs', error ? 'text-destructive' : 'text-muted-foreground')}>
          {error ?? 'Simulação local: nenhum modelo de IA ou serviço externo é chamado. Enter envia, Shift+Enter quebra a linha.'}
        </p>
      </form>
    </div>
  )
}

function UserBubble({ text }: { text: string }) {
  return (
    <div className="flex justify-end">
      <p className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-foreground px-4 py-2.5 text-sm text-background">{text}</p>
    </div>
  )
}

function Thinking() {
  return (
    <div className="flex items-center gap-3 text-sm text-muted-foreground" role="status">
      <span className="flex size-8 items-center justify-center rounded-xl bg-primary/15">
        <Sparkles className="size-4 animate-pulse text-foreground motion-reduce:animate-none" aria-hidden="true" />
      </span>
      Analisando os dados de demonstração…
    </div>
  )
}

function AssistantMessage({ msg, onDecide, onFollowUp, onRetry }: { msg: AiMessage; onDecide: (ok: boolean) => void; onFollowUp: (p: string) => void; onRetry: () => void }) {
  const [stepsOpen, setStepsOpen] = useState(false)
  if (msg.error)
    return (
      <div role="alert" className="flex flex-col items-start gap-2 rounded-2xl border border-destructive/30 bg-destructive/5 p-4 text-sm">
        <p className="font-medium">{msg.error}</p>
        <Button size="sm" variant="secondary" icon={<RotateCcw aria-hidden="true" />} onClick={onRetry}>
          Tentar de novo
        </Button>
      </div>
    )
  const run = msg.run
  return (
    <div className="flex gap-3">
      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary/15" aria-hidden="true">
        <Sparkles className="size-4" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <p className="text-sm leading-relaxed">{msg.text}</p>

        {run && run.steps.length > 0 && (
          <div className="rounded-xl border border-border bg-muted/40">
            <button type="button" aria-expanded={stepsOpen} onClick={() => setStepsOpen((o) => !o)} className="flex w-full items-center justify-between gap-2 px-3 py-2 text-xs font-medium text-muted-foreground hover:text-foreground">
              {run.steps.length} {run.steps.length === 1 ? 'etapa' : 'etapas'} · {run.context.length} {run.context.length === 1 ? 'fonte' : 'fontes'}
              <ChevronDown className={cn('size-3.5 transition-transform', stepsOpen && 'rotate-180')} aria-hidden="true" />
            </button>
            {stepsOpen && (
              <div className="flex flex-col gap-3 border-t border-border px-3 py-3">
                <ol className="flex flex-col gap-1.5">
                  {run.steps.map((s, i) => (
                    <li key={s.id} className="flex items-start gap-2 text-xs">
                      <span className={cn('mt-px flex size-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold', s.status === 'done' ? 'bg-success/20 text-success' : 'bg-muted text-muted-foreground')}>{i + 1}</span>
                      <span className={s.status === 'skipped' ? 'text-muted-foreground' : undefined}>{s.label}</span>
                    </li>
                  ))}
                </ol>
                {run.context.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {run.context.map((c) => (
                      <MzLink key={c.label} href={c.href} className="rounded-full border border-border bg-card px-2.5 py-1 text-xs hover:border-foreground/30">
                        {c.label} · {c.count}
                      </MzLink>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {run?.results.map((r, i) => <ResultView key={i} result={r} />)}

        {run?.approval && (
          <div className={cn('flex flex-col gap-3 rounded-xl border p-4', run.approval.status === 'pending' ? 'border-primary/50 bg-primary/[0.06]' : 'border-border bg-muted/40')}>
            <div className="flex flex-col gap-1">
              <p className="text-sm font-semibold">{run.approval.title}</p>
              <p className="text-xs leading-relaxed text-muted-foreground">{run.approval.detail}</p>
            </div>
            {run.approval.status === 'pending' ? (
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="primary" icon={<Check aria-hidden="true" />} onClick={() => onDecide(true)}>
                  Confirmar
                </Button>
                <Button size="sm" variant="ghost" icon={<X aria-hidden="true" />} onClick={() => onDecide(false)}>
                  Agora não
                </Button>
              </div>
            ) : (
              <Badge tone={run.approval.status === 'approved' ? 'success' : 'neutral'}>{run.approval.status === 'approved' ? 'Confirmado e feito' : 'Recusado'}</Badge>
            )}
          </div>
        )}

        {run && run.followUps.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {run.followUps.map((f) => (
              <button key={f} type="button" onClick={() => onFollowUp(f)} className="rounded-full border border-border px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground">
                {f}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

const TONE_TEXT = { neutral: 'text-foreground', success: 'text-success', warning: 'text-warning', danger: 'text-destructive' } as const

function ResultView({ result }: { result: AiResult }) {
  if (result.kind === 'metrics')
    return (
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {result.items.map((m) => (
          <div key={m.label} className="flex flex-col gap-0.5 rounded-xl border border-border bg-card px-3 py-2.5">
            <dt className="text-[11px] text-muted-foreground">{m.label}</dt>
            <dd className={cn('font-display text-base font-semibold tabular-nums', TONE_TEXT[m.tone])}>{m.value}</dd>
          </div>
        ))}
      </dl>
    )
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-border text-muted-foreground">
              {result.columns.map((c, i) => (
                <th key={c} scope="col" className={cn('px-3 py-2 font-medium', i === 0 ? 'text-left' : 'text-right')}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {result.rows.map((r, ri) => (
              <tr key={ri} className="border-b border-border last:border-0">
                {r.map((cell, ci) => (
                  <td key={ci} className={cn('px-3 py-2', ci === 0 ? 'text-left font-medium' : 'text-right tabular-nums')}>
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {result.href && (
        <MzLink href={result.href} className="block border-t border-border px-3 py-2 text-xs font-medium hover:bg-accent">
          Abrir no sistema
        </MzLink>
      )}
    </div>
  )
}

function HistoryList({ items, currentId, onPick, onDelete }: { items: AiConversation[]; currentId: string | null; onPick: (id: string) => void; onDelete: (id: string) => void }) {
  if (!items.length) return <p className="text-sm text-muted-foreground">Nenhuma conversa ainda. Suas conversas ficam só para você.</p>
  return (
    <ul className="flex flex-col gap-1">
      {items.map((c) => (
        <li key={c.id} className={cn('group flex items-center gap-2 rounded-xl px-2 hover:bg-accent', c.id === currentId && 'bg-accent')}>
          <button type="button" onClick={() => onPick(c.id)} className="flex min-w-0 flex-1 flex-col py-2 text-left">
            <span className="truncate text-sm font-medium">{c.title}</span>
            <span className="text-xs text-muted-foreground">
              {new Date(c.updatedAt).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })} · {c.messages.length} mensagens
            </span>
          </button>
          <Button size="icon-sm" variant="ghost" aria-label={`Apagar conversa ${c.title}`} onClick={() => onDelete(c.id)}>
            <Trash2 aria-hidden="true" />
          </Button>
        </li>
      ))}
    </ul>
  )
}

/** Event-time helper (kept outside the component so the clock is never read during render). */
function tomorrowAtTen(): Date {
  const due = new Date(Date.now() + 86_400_000)
  due.setHours(10, 0, 0, 0)
  return due
}
