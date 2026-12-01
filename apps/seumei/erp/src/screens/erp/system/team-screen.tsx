'use client'

import { Check, KeyRound, MailPlus, MoreHorizontal, RefreshCcw, ShieldAlert, UserMinus, UserX } from 'lucide-react'
import { useState } from 'react'
import { relative } from '@/formatters'
import { encodeInvite } from '@/domain/auth/invite'
import { CAPABILITIES, ROLE_CAPABILITIES, assignableRoles, capabilitiesOf, isLastOwner, visiblePermissions } from '@/domain/erp/permissions'
import { useExperience } from '@/screens/suite/experience'
import { useErp, useErpActions } from '@/mocks/store'
import type { Member, RoleId } from '@/mocks/types'
import { useUndoToast } from '@/screens/erp/common/helpers'
import { useUrlTab } from '@/screens/erp/common/use-url-tab'
import { Callout, ConfirmDialog, Dialog, Menu, PageHeader, PageLayout, Panel, Tabs, useToast } from '@matriz/blocks'
import { Avatar, Badge, Button, Checkbox, ChoiceCards, Field, Input } from '@matriz/primitives'
import { MEMBER_STATUS, ROLE, VocabBadge } from '@matriz/product-ui/seumei-erp'
import { cn } from '@matriz/react-utils'
import { Timeline } from '@matriz/ui'
import { fmtDateTime } from '@/formatters'

const ROLES = Object.keys(ROLE) as RoleId[]
const TEAM_TABS = ['people', 'roles', 'history'] as const

export function TeamScreen() {
  const state = useErp()
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const { experience } = useExperience()
  const [tab, setTab] = useUrlTab('aba', TEAM_TABS, 'people')
  const [extrasFor, setExtrasFor] = useState<Member | null>(null)
  const [suspending, setSuspending] = useState<Member | null>(null)
  const rows = visiblePermissions(experience)
  const roleCols = assignableRoles(ROLES, experience)
  const hiddenRows = CAPABILITIES.length - rows.length
  const teamAudit = state.audit.filter((a) => a.entity.type === 'Equipe')
  const [inviting, setInviting] = useState(false)
  const [roleFor, setRoleFor] = useState<Member | null>(null)
  const [removing, setRemoving] = useState<Member | null>(null)
  const me = state.members.find((m) => m.id === state.currentMemberId)
  const canManage = me ? capabilitiesOf(me).has('team.manage') : false
  return (
    <PageLayout>
      <PageHeader
        title="Equipe"
        description="Quem acessa o ERP e o que cada pessoa pode fazer. Permissões vêm do papel; extras aparecem separados."
        actions={
          canManage && (
            <Button variant="primary" icon={<MailPlus aria-hidden="true" />} onClick={() => setInviting(true)}>
              Convidar pessoa
            </Button>
          )
        }
        tabs={
          <Tabs
            label="Equipe"
            value={tab}
            onValueChange={setTab}
            items={[
              { value: 'people', label: 'Pessoas', count: state.members.length },
              { value: 'roles', label: 'Papéis e permissões' },
              { value: 'history', label: 'Histórico', count: teamAudit.length },
            ]}
          />
        }
      />
      {!canManage && <Callout tone="info" icon={<ShieldAlert aria-hidden="true" />}>Você pode ver a equipe, mas só quem tem permissão de equipe convida ou altera papéis.</Callout>}
      {tab === 'people' ? (
        <Panel flush>
          <ul className="divide-y divide-border">
            {state.members.map((m) => {
              const last = isLastOwner(state.members, m.id)
              return (
                <li key={m.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
                  <Avatar name={m.name} />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 font-medium">
                      {m.name}
                      {m.id === state.currentMemberId && <Badge tone="brand">Você</Badge>}
                      {m.extraCapabilities.length > 0 && <Badge tone="info">+{m.extraCapabilities.length} extra</Badge>}
                    </p>
                    <p className="truncate text-sm text-muted-foreground">
                      {m.email} · {m.status === 'invited' ? `convidada ${m.invitedAt ? relative(m.invitedAt) : ''}` : m.lastActiveAt ? `ativa ${relative(m.lastActiveAt)}` : 'nunca entrou'}
                    </p>
                  </div>
                  <span className="text-sm font-medium">{ROLE[m.role].label}</span>
                  <VocabBadge meta={MEMBER_STATUS[m.status]} />
                  {canManage && (
                    <Menu
                      label={`Ações para ${m.name}`}
                      trigger={(p) => (
                        <Button variant="ghost" size="icon-sm" onClick={p.toggle} aria-expanded={p['aria-expanded']} aria-haspopup="menu" aria-controls={p['aria-controls']} aria-label={`Ações para ${m.name}`}>
                          <MoreHorizontal aria-hidden="true" />
                        </Button>
                      )}
                      items={[
                        { label: 'Trocar papel', icon: <RefreshCcw aria-hidden="true" />, onSelect: () => setRoleFor(m), disabled: last, disabledReason: 'Única pessoa proprietária' },
                        { label: 'Permissões extras', icon: <KeyRound aria-hidden="true" />, onSelect: () => setExtrasFor(m), disabled: m.role === 'owner', disabledReason: 'Proprietária(o) já tem tudo' },
                        ...(m.status === 'invited'
                          ? [{ label: 'Reenviar convite', icon: <MailPlus aria-hidden="true" />, onSelect: () => undoToast('Convite reenviado (simulado)', m.email) }]
                          : [
                              {
                                label: m.status === 'suspended' ? 'Reativar acesso' : 'Suspender acesso',
                                icon: <UserX aria-hidden="true" />,
                                disabled: last || m.id === state.currentMemberId,
                                disabledReason: 'Você não pode suspender a si mesma(o)',
                                onSelect: () => {
                                  if (m.status !== 'suspended') return setSuspending(m)
                                  actions.updateMember(m.id, { status: 'active' }, 'Reativado')
                                  undoToast('Acesso reativado', m.name)
                                },
                              },
                            ]),
                        { type: 'separator' as const },
                        { label: 'Revogar acesso', icon: <UserMinus aria-hidden="true" />, tone: 'danger' as const, disabled: last || m.id === state.currentMemberId, onSelect: () => setRemoving(m) },
                      ]}
                    />
                  )}
                </li>
              )
            })}
          </ul>
          {state.members.length <= 1 && (
            // A one-person team looked like an empty/broken screen: say why and offer the next step.
            <div role="status" className="flex flex-col items-center gap-3 border-t border-border px-6 py-10 text-center">
              <p className="font-display text-base font-semibold">Por enquanto, só você por aqui</p>
              <p className="max-w-sm text-sm text-muted-foreground">Convide quem ajuda no caixa, na cozinha ou no atendimento. Cada pessoa vê só o que o papel dela permite.</p>
              {canManage && (
                <Button variant="primary" icon={<MailPlus aria-hidden="true" />} onClick={() => setInviting(true)}>
                  Convidar a primeira pessoa
                </Button>
              )}
            </div>
          )}
        </Panel>
      ) : tab === 'history' ? (
        <Panel title="Histórico da equipe" description="Convites, trocas de papel, suspensões e permissões extras.">
          {teamAudit.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nada registrado ainda.</p>
          ) : (
            <Timeline items={teamAudit.slice(0, 30).map((a) => ({ id: a.id, title: `${a.action} · ${a.entity.label}`, description: a.detail ?? undefined, time: fmtDateTime(a.at), actor: state.members.find((x) => x.id === a.actorId)?.name ?? 'Pessoa removida' }))} />
          )}
        </Panel>
      ) : (
        <Panel flush title="Matriz de permissões" description="O que cada papel faz por padrão. Só aparecem áreas ligadas na sua empresa; papel não liga módulo.">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[42rem] text-sm">
              <caption className="sr-only">Permissões por papel</caption>
              <thead>
                <tr className="border-b border-border">
                  <th scope="col" className="px-5 py-3 text-left font-medium text-muted-foreground">
                    Permissão
                  </th>
                  {roleCols.map((r) => (
                    <th key={r} scope="col" className="px-3 py-3 text-center font-medium">
                      {ROLE[r].label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <tr key={c.id} className="border-b border-border last:border-0">
                    <th scope="row" className="px-5 py-2.5 text-left font-normal">
                      {c.label}
                      <span className="block text-xs text-muted-foreground">{c.group}</span>
                    </th>
                    {roleCols.map((r) => (
                      <td key={r} className="px-3 py-2.5 text-center">
                        {ROLE_CAPABILITIES[r].includes(c.id) ? <Check className="mx-auto size-4 text-success" aria-label="Sim" /> : <span className="text-muted-foreground" aria-label="Não">—</span>}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {hiddenRows > 0 && <p className="border-t border-border px-5 py-3 text-sm text-muted-foreground">{hiddenRows} permissão(ões) de áreas desligadas estão ocultas. Elas voltam se o módulo for reativado.</p>}
        </Panel>
      )}
      {extrasFor && <ExtrasDialog member={extrasFor} onClose={() => setExtrasFor(null)} />}
      <ConfirmDialog
        open={suspending !== null}
        onOpenChange={(o) => !o && setSuspending(null)}
        tone="danger"
        title={`Suspender o acesso de ${suspending?.name}?`}
        consequences={['A pessoa não consegue entrar até ser reativada.', 'Papel, permissões e histórico ficam guardados.']}
        confirmLabel="Suspender"
        onConfirm={() => {
          if (suspending) actions.updateMember(suspending.id, { status: 'suspended' }, 'Suspenso')
          undoToast('Acesso suspenso', suspending?.name)
          setSuspending(null)
        }}
      />
      {inviting && <InviteDialog onClose={() => setInviting(false)} />}
      {roleFor && <RoleDialog member={roleFor} onClose={() => setRoleFor(null)} />}
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        tone="danger"
        title={`Revogar o acesso de ${removing?.name}?`}
        consequences={['A pessoa sai da equipe e não entra mais no ERP.', 'O histórico do que ela fez continua na auditoria.']}
        confirmLabel="Revogar acesso"
        onConfirm={() => {
          if (removing) actions.removeMember(removing.id)
          undoToast('Acesso revogado', removing?.name)
          setRemoving(null)
        }}
      />
    </PageLayout>
  )
}

function InviteDialog({ onClose }: { onClose: () => void }) {
  const state = useErp()
  const actions = useErpActions()
  const { toast } = useToast()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const { experience, snapshot } = useExperience()
  const [role, setRole] = useState<RoleId>('cashier')
  const [tried, setTried] = useState(false)
  const bad = !/^\S+@\S+\.\S+$/.test(email)
  const dupe = state.members.some((m) => m.email.toLowerCase() === email.trim().toLowerCase())
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Convidar pessoa"
      description="Geramos um link de convite (copiado automaticamente). O envio por e-mail entra junto com o provedor de e-mail."
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              setTried(true)
              if (!name.trim() || bad || dupe) return
              actions.inviteMember({ name: name.trim(), email: email.trim(), role })
              const inviter = state.members.find((m) => m.id === state.currentMemberId)?.name ?? 'A equipe'
              const link = `${window.location.origin}/convite/${encodeInvite({ company: snapshot.company.name || 'Sua empresa', inviter, name: name.trim(), email: email.trim(), role })}`
              void navigator.clipboard?.writeText(link).catch(() => {})
              toast({ title: 'Convite criado · link copiado', description: `${name.trim()} como ${ROLE[role].label}. Envie o link ou aguarde o e-mail.`, tone: 'success' })
              onClose()
            }}
          >
            Convidar
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nome" required error={tried && !name.trim() ? 'Obrigatório' : undefined}>
            <Input value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          </Field>
          <Field label="E-mail" required error={tried ? (bad ? 'E-mail inválido' : dupe ? 'Já faz parte da equipe' : undefined) : undefined}>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
        </div>
        <ChoiceCards legend="Papel" value={role} onValueChange={setRole} columns={2} options={assignableRoles(ROLES, experience).filter((r) => r !== 'owner').map((r) => ({ value: r, label: ROLE[r].label, description: ROLE[r].description }))} />
      </div>
    </Dialog>
  )
}

function RoleDialog({ member, onClose }: { member: Member; onClose: () => void }) {
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const { experience } = useExperience()
  const [role, setRole] = useState<RoleId>(member.role)
  const before = ROLE_CAPABILITIES[member.role]
  const after = ROLE_CAPABILITIES[role]
  const gained = after.filter((c) => !before.includes(c))
  const lost = before.filter((c) => !after.includes(c))
  const label = (id: string) => CAPABILITIES.find((c) => c.id === id)?.label
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={`Papel de ${member.name}`}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            disabled={role === member.role}
            onClick={() => {
              actions.updateMember(member.id, { role }, `Papel: ${ROLE[member.role].label} → ${ROLE[role].label}`)
              undoToast('Papel alterado', `${member.name}: ${ROLE[role].label}`)
              onClose()
            }}
          >
            Salvar papel
          </Button>
        </>
      }
    >
      <ChoiceCards legend="Novo papel" value={role} onValueChange={setRole} columns={2} options={[...new Set([...assignableRoles(ROLES, experience), member.role])].map((r) => ({ value: r, label: ROLE[r].label, description: ROLE[r].description }))} />
      {role !== member.role && (
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <div className={cn('rounded-xl p-3 text-sm', gained.length ? 'bg-success/10' : 'bg-sunken/70')}>
            <p className="font-semibold">Ganha</p>
            <ul className="mt-1 list-inside list-disc text-muted-foreground">{gained.length ? gained.map((c) => <li key={c}>{label(c)}</li>) : <li>Nada novo</li>}</ul>
          </div>
          <div className={cn('rounded-xl p-3 text-sm', lost.length ? 'bg-destructive/8' : 'bg-sunken/70')}>
            <p className="font-semibold">Perde</p>
            <ul className="mt-1 list-inside list-disc text-muted-foreground">{lost.length ? lost.map((c) => <li key={c}>{label(c)}</li>) : <li>Nada</li>}</ul>
          </div>
        </div>
      )}
    </Dialog>
  )
}

function ExtrasDialog({ member, onClose }: { member: Member; onClose: () => void }) {
  const actions = useErpActions()
  const undoToast = useUndoToast()
  const { experience } = useExperience()
  const fromRole = new Set(ROLE_CAPABILITIES[member.role])
  const options = visiblePermissions(experience).filter((c) => !fromRole.has(c.id))
  const [extras, setExtras] = useState(member.extraCapabilities)
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={`Permissões extras de ${member.name}`}
      description={`Além do papel ${ROLE[member.role].label}. Extras ficam separados e aparecem no histórico.`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              const added = extras.filter((e) => !member.extraCapabilities.includes(e))
              const removed = member.extraCapabilities.filter((e) => !extras.includes(e))
              const label = (id: string) => CAPABILITIES.find((c) => c.id === id)?.label ?? id
              actions.updateMember(member.id, { extraCapabilities: extras }, [...added.map((a) => `+ ${label(a)}`), ...removed.map((r) => `− ${label(r)}`)].join(' · ') || 'Sem mudança')
              undoToast('Permissões extras salvas', member.name)
              onClose()
            }}
          >
            Salvar
          </Button>
        </>
      }
    >
      {options.length === 0 ? (
        <p className="text-sm text-muted-foreground">O papel já cobre todas as áreas ligadas.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {options.map((c) => (
            <Checkbox key={c.id} checked={extras.includes(c.id)} onCheckedChange={(v) => setExtras((l) => (v ? [...l, c.id] : l.filter((x) => x !== c.id)))} label={c.label} description={c.group} />
          ))}
        </div>
      )}
    </Dialog>
  )
}
