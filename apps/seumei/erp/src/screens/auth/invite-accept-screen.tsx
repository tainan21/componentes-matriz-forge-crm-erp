'use client'

import { ArrowRight, Check, Loader2, MailOpen } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useState, useTransition } from 'react'
import { confirmLoginCode, requestLoginCode } from '../../../app/entrar/actions'
import { ROLE_PITCH, type InvitePayload } from '@/domain/auth/invite'
import { cn } from '@matriz/react-utils'
import { OtpInput } from './otp-input'

type Phase = 'invite' | 'code' | 'welcome'

const initials = (s: string) =>
  s
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('') || 'S'

export function InviteAcceptScreen({ invite }: { invite: InvitePayload }) {
  const [phase, setPhase] = useState<Phase>('invite')
  const [code, setCode] = useState('')
  const [devCode, setDevCode] = useState<string>()
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const role = ROLE_PITCH[invite.role]
  const firstName = invite.name.split(' ')[0] || 'você'

  const accept = () =>
    start(async () => {
      setError(null)
      const r = await requestLoginCode(invite.email)
      if (!r.ok) return setError(r.error)
      setDevCode(r.devCode)
      setPhase('code')
    })

  const verify = (value: string) =>
    start(async () => {
      setError(null)
      const r = await confirmLoginCode(value)
      if (!r.ok) {
        setCode('')
        return setError(r.error)
      }
      setPhase('welcome')
    })

  if (phase === 'welcome') return <FirstMoment name={firstName} company={invite.company} roleTitle={role.title} can={role.can} />

  return (
    <main className="relative flex min-h-dvh w-full items-center justify-center overflow-hidden bg-background px-6">
      <div className="nf-grid pointer-events-none absolute inset-0" aria-hidden="true" />
      <div className="pointer-events-none absolute left-1/2 top-0 h-80 w-[44rem] -translate-x-1/2 rounded-full bg-primary/20 blur-[120px]" aria-hidden="true" />

      <div className="relative flex w-full max-w-md flex-col gap-8">
        {phase === 'invite' ? (
          <div key="invite" className="mz-rise flex flex-col gap-8">
            <div className="flex items-center gap-3">
              <span className="flex size-14 items-center justify-center rounded-2xl bg-primary text-lg font-semibold text-primary-foreground shadow-lg shadow-primary/30">
                {initials(invite.company)}
              </span>
              <span className="flex -space-x-2" aria-hidden="true">
                <span className="flex size-9 items-center justify-center rounded-full border-2 border-background bg-muted text-xs font-semibold text-foreground">{initials(invite.inviter)}</span>
                <span className="flex size-9 items-center justify-center rounded-full border-2 border-dashed border-primary bg-background text-xs font-semibold text-primary">{initials(invite.name || invite.email)}</span>
              </span>
            </div>
            <div className="flex flex-col gap-3">
              <p className="inline-flex items-center gap-2 text-sm text-muted-foreground"><MailOpen className="size-4" aria-hidden="true" /> Convite para {invite.email}</p>
              <h1 className="text-balance text-3xl font-semibold leading-tight tracking-tight text-foreground">
                {invite.inviter} chamou você para a equipe da <span className="text-primary">{invite.company}</span>
              </h1>
            </div>
            <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card/80 p-5 backdrop-blur">
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Seu papel · {role.title}</p>
              <ul className="flex flex-col gap-2">
                {role.can.map((c) => (
                  <li key={c} className="flex items-center gap-2 text-sm text-foreground"><Check className="size-4 text-primary" aria-hidden="true" /> {c}</li>
                ))}
              </ul>
            </div>
            {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
            <button type="button" onClick={accept} disabled={pending} className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-60">
              {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null} Aceitar convite <ArrowRight className="size-4" aria-hidden="true" />
            </button>
            <p className="text-center text-xs text-muted-foreground">Vamos confirmar seu e-mail com um código. Sem senha.</p>
          </div>
        ) : (
          <div key="code" className="mz-rise flex flex-col gap-6">
            <div className="flex flex-col gap-2">
              <h1 className="text-3xl font-semibold tracking-tight text-foreground">Confirme que é você</h1>
              <p className="text-sm text-muted-foreground">Enviamos um código para <span className="font-medium text-foreground">{invite.email}</span>.</p>
            </div>
            <OtpInput value={code} onChange={setCode} onComplete={verify} invalid={Boolean(error)} disabled={pending} />
            <div aria-live="polite" className="min-h-5 text-sm">{error ? <span className="text-destructive">{error}</span> : pending ? <span className="text-muted-foreground">Verificando…</span> : null}</div>
            {devCode ? (
              <p className="rounded-xl border border-dashed border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                Ambiente de testes: código <span className="font-mono font-semibold tracking-widest text-foreground">{devCode}</span>
              </p>
            ) : null}
          </div>
        )}
      </div>
    </main>
  )
}

/** First interaction: the workspace "assembles" around the new member, then hands off to the ERP. */
function FirstMoment({ name, company, roleTitle, can }: { name: string; company: string; roleTitle: string; can: string[] }) {
  const router = useRouter()
  const steps = [`Entrando na ${company}`, `Ativando o papel ${roleTitle}`, ...can.map((c) => `Liberando ${c.toLowerCase()}`), 'Preparando seu painel']
  const [done, setDone] = useState(0)

  useEffect(() => {
    if (done >= steps.length) {
      const t = setTimeout(() => router.push('/erp'), 1100)
      return () => clearTimeout(t)
    }
    const t = setTimeout(() => setDone((d) => d + 1), done === 0 ? 700 : 520)
    return () => clearTimeout(t)
  }, [done, steps.length, router])

  const finished = done >= steps.length

  return (
    <main className="relative flex min-h-dvh w-full items-center justify-center overflow-hidden bg-background px-6">
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden="true">
        {[22, 34, 46].map((r, i) => (
          <span
            key={r}
            className="absolute rounded-full border border-primary/20"
            style={{ width: `${r}rem`, height: `${r}rem`, animation: `mz-orbit ${18 + i * 8}s linear infinite${i % 2 ? ' reverse' : ''}` }}
          >
            <span className="absolute -top-1 left-1/2 size-2 -translate-x-1/2 rounded-full bg-primary shadow-[0_0_16px_var(--primary)]" />
          </span>
        ))}
        <span className={cn('absolute size-72 rounded-full bg-primary/25 blur-[100px] transition-all duration-1000', finished && 'size-[60rem] bg-primary/15')} />
      </div>

      <div className="relative flex w-full max-w-md flex-col items-center gap-8 text-center">
        <div className="mz-rise flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">Bem-vinda(o) à equipe</p>
          <h1 className="text-balance text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">Oi, {name}.</h1>
        </div>
        <ol className="flex w-full flex-col gap-2 text-left" aria-live="polite">
          {steps.map((s, i) => {
            const state = i < done ? 'done' : i === done ? 'active' : 'idle'
            return (
              <li
                key={s}
                className={cn(
                  'flex items-center gap-3 rounded-xl border px-4 py-3 text-sm transition-all duration-500',
                  state === 'idle' && 'translate-y-1 border-transparent opacity-30',
                  state === 'active' && 'border-primary/40 bg-primary/5 text-foreground',
                  state === 'done' && 'border-border bg-card/70 text-foreground',
                )}
              >
                <span className={cn('flex size-6 shrink-0 items-center justify-center rounded-full transition-colors', state === 'done' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground')}>
                  {state === 'done' ? <Check className="size-3.5" aria-hidden="true" /> : state === 'active' ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : null}
                </span>
                {s}
              </li>
            )
          })}
        </ol>
        <p className={cn('text-sm font-medium text-primary transition-opacity duration-500', finished ? 'opacity-100' : 'opacity-0')}>Tudo pronto. Abrindo…</p>
      </div>
    </main>
  )
}
