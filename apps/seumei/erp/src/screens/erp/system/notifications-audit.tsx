'use client'

import { ArrowLeft, BellOff, CheckCheck, Download, Settings2 } from 'lucide-react'
import { useState } from 'react'
import { dayKey, fmtDateTime, fmtTime, relative } from '@/formatters'
import { derive } from '@/mocks/selectors'
import { useErp, useErpActions } from '@/mocks/store'
import type { AppNotification, AuditEntry, NotificationPrefs } from '@/mocks/types'
import { availableNotificationKinds, visibleNotifications } from '@/domain/experience/notifications'
import { LinkButton, useUndoToast } from '@/screens/erp/common/helpers'
import { useExperience } from '@/screens/erp/shell/experience'
import { CollectionToolbar, DataTable, type DataColumn, type FilterValues, PageHeader, PageLayout, Panel, SaveBar, applyFilters, matchesSearch } from '@matriz/blocks'
import { Button, Checkbox, Input, SegmentedControl, Switch } from '@matriz/primitives'
import { NOTIFICATION_KIND, SEVERITY_TONE } from '@matriz/product-ui/seumei-erp'
import { cn, downloadCsv, MzLink } from '@matriz/react-utils'
import { EmptyState, StatusBadge } from '@matriz/ui'

const dayLabel = (k: string) => {
  const today = dayKey(Date.now())
  const y = dayKey(Date.now() - 86400_000)
  if (k === today) return 'Hoje'
  if (k === y) return 'Ontem'
  return new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: '2-digit', month: 'short', timeZone: 'America/Sao_Paulo' }).format(new Date(k + 'T12:00:00-03:00'))
}

/* ====================== Notifications ====================== */

export function NotificationsScreen() {
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const { experience } = useExperience()
  const [view, setView] = useState('unread')
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState<FilterValues>({})
  const visible = visibleNotifications(state.notifications, experience)
  const list = applyFilters(
    visible.filter((n) => matchesSearch(search, n.title, n.body)).filter((n) => (view === 'unread' ? !n.read : view === 'critical' ? n.severity === 'critical' || n.severity === 'warning' : true)),
    filters,
    { kind: (n) => n.kind },
  )
  const groups = new Map<string, AppNotification[]>()
  for (const n of list) groups.set(dayKey(n.at), [...(groups.get(dayKey(n.at)) ?? []), n])
  const unread = visible.filter((n) => !n.read)
  return (
    <PageLayout>
      <PageHeader
        title="Notificações"
        description="Avisos que pedem atenção ou registram algo importante. Clique para ir direto ao que precisa ser feito."
        actions={
          <>
            <LinkButton href="/erp/notifications/preferences" variant="ghost" icon={<Settings2 aria-hidden="true" />}>
              Preferências
            </LinkButton>
            <Button
              variant="secondary"
              icon={<CheckCheck aria-hidden="true" />}
              disabled={unread.length === 0}
              onClick={() => {
                actions.markNotifications(unread.map((n) => n.id), true)
                undoToast(`${unread.length} marcada(s) como lida(s)`)
              }}
            >
              Marcar todas como lidas
            </Button>
          </>
        }
      />
      <Panel flush>
        <div className="p-4">
          <CollectionToolbar
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder="Buscar nas notificações"
            views={[
              { id: 'unread', label: 'Não lidas', count: unread.length },
              { id: 'critical', label: 'Importantes', count: visible.filter((n) => n.severity === 'critical' || n.severity === 'warning').length },
              { id: 'all', label: 'Todas', count: visible.length },
            ]}
            activeView={view}
            onViewChange={setView}
            filters={[{ id: 'kind', label: 'Área', multiple: true, options: [...new Set(visible.map((n) => n.kind))].map((value) => ({ value, label: NOTIFICATION_KIND[value] })) }]}
            values={filters}
            onValuesChange={setFilters}
            resultCount={list.length}
          />
        </div>
        {list.length === 0 ? (
          <div className="p-5">
            <EmptyState icon={<BellOff aria-hidden="true" />} variant="no-results" title={view === 'unread' ? 'Tudo lido' : 'Nenhuma notificação'} description={view === 'unread' ? 'Quando algo precisar de você, aparece aqui e no sino.' : undefined} />
          </div>
        ) : (
          [...groups.entries()].map(([k, items]) => (
            <section key={k} aria-label={dayLabel(k)}>
              <h2 className="border-y border-border bg-sunken/60 px-5 py-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground first-letter:uppercase">{dayLabel(k)}</h2>
              <ul className="divide-y divide-border">
                {items.map((n) => {
                  const body = (
                    <>
                      <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', n.read ? 'bg-transparent' : 'bg-primary')} aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className={cn('font-medium', n.read && 'text-muted-foreground')}>{n.title}</span>
                          <StatusBadge tone={SEVERITY_TONE[n.severity]}>{NOTIFICATION_KIND[n.kind]}</StatusBadge>
                        </span>
                        <span className="block text-sm text-muted-foreground">{n.body}</span>
                      </span>
                      <span className="tabular shrink-0 text-xs text-muted-foreground">{fmtTime(n.at)}</span>
                    </>
                  )
                  return (
                    <li key={n.id} className="group relative flex items-start gap-2">
                      {n.href ? (
                        <MzLink href={n.href} onClick={() => !n.read && actions.markNotifications([n.id], true)} className="flex flex-1 items-start gap-3 px-5 py-3 hover:bg-accent/50">
                          {body}
                        </MzLink>
                      ) : (
                        <div className="flex flex-1 items-start gap-3 px-5 py-3">{body}</div>
                      )}
                      <Button variant="ghost" size="xs" className="absolute right-3 top-8 opacity-0 transition-opacity focus-visible:opacity-100 group-hover:opacity-100" onClick={() => actions.markNotifications([n.id], !n.read)}>
                        {n.read ? 'Marcar não lida' : 'Marcar lida'}
                      </Button>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))
        )}
      </Panel>
    </PageLayout>
  )
}

/* ====================== Preferences ====================== */

export function NotificationPreferences() {
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const [draft, setDraft] = useState<NotificationPrefs>(state.notificationPrefs)
  const dirty = JSON.stringify(draft) !== JSON.stringify(state.notificationPrefs)
  const { experience } = useExperience()
  const kinds = availableNotificationKinds(experience)
  const setCell = (k: AppNotification['kind'], ch: 'inApp' | 'email' | 'push', v: boolean) => setDraft((d) => ({ ...d, channels: { ...d.channels, [k]: { ...d.channels[k], [ch]: v } } }))
  return (
    <PageLayout width="narrow">
      <PageHeader
        title="Preferências de notificação"
        description="Escolha o que chega e por onde. Avisos críticos de estoque zerado e pagamento falho sempre aparecem no ERP."
        actions={
          <LinkButton href="/erp/notifications" variant="ghost" icon={<ArrowLeft aria-hidden="true" />}>
            Notificações
          </LinkButton>
        }
      />
      <Panel title="Por área" flush>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <caption className="sr-only">Canais de notificação por área</caption>
            <thead>
              <tr className="border-b border-border text-xs text-muted-foreground">
                <th scope="col" className="px-5 py-2.5 text-left font-medium">
                  Área
                </th>
                <th scope="col" className="px-3 py-2.5 font-medium">
                  No ERP
                </th>
                <th scope="col" className="px-3 py-2.5 font-medium">
                  E-mail
                </th>
                <th scope="col" className="px-3 py-2.5 font-medium">
                  Celular
                </th>
              </tr>
            </thead>
            <tbody>
              {kinds.map((k) => (
                <tr key={k} className="border-b border-border last:border-0">
                  <th scope="row" className="px-5 py-2.5 text-left font-medium">
                    {NOTIFICATION_KIND[k]}
                  </th>
                  {(['inApp', 'email', 'push'] as const).map((ch) => (
                    <td key={ch} className="px-3 py-2.5 text-center">
                      <span className="inline-flex justify-center">
                        <Checkbox checked={draft.channels[k]?.[ch] ?? false} onCheckedChange={(v) => setCell(k, ch, v)} aria-label={`${NOTIFICATION_KIND[k]} por ${ch === 'inApp' ? 'ERP' : ch === 'email' ? 'e-mail' : 'celular'}`} />
                      </span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <Panel title="Resumo por e-mail">
        <SegmentedControl
          label="Frequência do resumo"
          value={draft.digest}
          onValueChange={(v) => setDraft((d) => ({ ...d, digest: v }))}
          options={[
            { value: 'off', label: 'Desligado' },
            { value: 'daily', label: 'Diário' },
            { value: 'weekly', label: 'Semanal' },
          ]}
        />
      </Panel>
      <Panel title="Horário de silêncio" description="Sem e-mail ou celular nesse intervalo. No ERP continua tudo registrado.">
        <Switch checked={draft.quietHours.enabled} onCheckedChange={(v) => setDraft((d) => ({ ...d, quietHours: { ...d.quietHours, enabled: v } }))} label="Ativar horário de silêncio" />
        {draft.quietHours.enabled && (
          <div className="mt-4 flex items-center gap-2">
            <Input type="time" value={draft.quietHours.from} onChange={(e) => setDraft((d) => ({ ...d, quietHours: { ...d.quietHours, from: e.target.value } }))} aria-label="Início do silêncio" className="w-28" />
            <span className="text-muted-foreground">até</span>
            <Input type="time" value={draft.quietHours.to} onChange={(e) => setDraft((d) => ({ ...d, quietHours: { ...d.quietHours, to: e.target.value } }))} aria-label="Fim do silêncio" className="w-28" />
          </div>
        )}
      </Panel>
      <SaveBar
        dirty={dirty}
        onDiscard={() => setDraft(state.notificationPrefs)}
        onSave={() => {
          actions.updateNotificationPrefs(draft)
          undoToast('Preferências salvas')
        }}
      />
    </PageLayout>
  )
}

/* ====================== Audit ====================== */

export function AuditScreen() {
  const state = useErp()
  const d = derive(state)
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState<FilterValues>({})
  const types = [...new Set(state.audit.map((a) => a.entity.type))].sort()
  const rows = applyFilters(
    state.audit.filter((a) => matchesSearch(search, a.action, a.entity.label, a.entity.type, a.detail ?? '', d.memberName.get(a.actorId) ?? '')),
    filters,
    { actor: (a) => a.actorId, type: (a) => a.entity.type },
  )
  const columns: DataColumn<AuditEntry>[] = [
    { id: 'at', header: 'Quando', sortValue: (a) => a.at, cell: (a) => <span className="flex flex-col"><span className="tabular text-sm">{fmtDateTime(a.at)}</span><span className="text-xs text-muted-foreground">{relative(a.at)}</span></span> },
    { id: 'actor', header: 'Quem', sortValue: (a) => d.memberName.get(a.actorId) ?? '', cell: (a) => d.memberName.get(a.actorId) ?? 'Sistema' },
    { id: 'action', header: 'O quê', cell: (a) => <span className="font-medium">{a.action}</span> },
    { id: 'entity', header: 'Registro', cell: (a) => <span className="flex flex-col"><span className="text-sm">{a.entity.label}</span><span className="text-xs text-muted-foreground">{a.entity.type}</span></span> },
    { id: 'detail', header: 'Detalhe', hideBelow: 'lg', cell: (a) => <span className="text-sm text-muted-foreground">{a.detail ?? '—'}</span> },
  ]
  return (
    <PageLayout width="wide">
      <PageHeader
        title="Auditoria"
        description="Registro imutável de quem fez o quê e quando. Útil para entender um saldo, um preço ou uma permissão que mudou."
        actions={
          <Button
            variant="secondary"
            icon={<Download aria-hidden="true" />}
            onClick={() => downloadCsv('auditoria.csv', ['Quando', 'Quem', 'Ação', 'Tipo', 'Registro', 'Detalhe'], rows.map((a) => [fmtDateTime(a.at), d.memberName.get(a.actorId) ?? 'Sistema', a.action, a.entity.type, a.entity.label, a.detail ?? '']))}
          >
            Exportar CSV
          </Button>
        }
      />
      <Panel flush>
        <div className="p-4">
          <CollectionToolbar
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder="Ação, registro, pessoa ou detalhe"
            filters={[
              { id: 'actor', label: 'Pessoa', multiple: true, options: state.members.map((m) => ({ value: m.id, label: m.name })) },
              { id: 'type', label: 'Tipo de registro', multiple: true, options: types.map((t) => ({ value: t, label: t })) },
            ]}
            values={filters}
            onValuesChange={setFilters}
            resultCount={rows.length}
          />
        </div>
        <DataTable rows={rows} columns={columns} getRowId={(a) => a.id} caption="Registro de auditoria" defaultSort={{ id: 'at', dir: 'desc' }} pageSize={20} empty={<EmptyState variant="no-results" title="Nada encontrado" />} />
      </Panel>
    </PageLayout>
  )
}
