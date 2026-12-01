'use client'

import { ArrowLeft, ArrowRight, Loader2, Mail, ShieldCheck } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useState, useTransition } from 'react'
import { confirmLoginCode, requestLoginCode } from '../../../app/entrar/actions'
import { MzLink } from '@matriz/react-utils'
import { OtpInput } from './otp-input'

type Step = 'email' | 'code' | 'done'

export function LoginScreen() {
  const router = useRouter()
  const [step, setStep] = useState<Step>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [devCode, setDevCode] = useState<string | undefined>()
  const [resendAt, setResendAt] = useState(0)
  const [now, setNow] = useState(() => Date.now())
  const [pending, start] = useTransition()

  useEffect(() => {
    if (step !== 'code') return
    const t = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(t)
  }, [step])

  const wait = Math.max(0, Math.ceil((resendAt - now) / 1000))

  const send = () =>
    start(async () => {
      setError(null)
      const r = await requestLoginCode(email)
      if (!r.ok) {
        setError(r.error)
        if (r.resendInMs) setResendAt(Date.now() + r.resendInMs)
        return
      }
      setEmail(r.email)
      setDevCode(r.devCode)
      setResendAt(Date.now() + r.resendInMs)
      setCode('')
      setStep('code')
    })

  const verify = (value: string) =>
    start(async () => {
      setError(null)
      const r = await confirmLoginCode(value)
      if (!r.ok) {
        setError(r.error)
        setCode('')
        return
      }
      setStep('done')
      setTimeout(() => router.push(r.redirectTo), 900)
    })

  return (
    <main className="grid min-h-dvh w-full bg-background lg:grid-cols-[1.1fr_1fr]">
      <AuthVisual />
      <section className="flex min-h-dvh flex-col px-6 py-8 sm:px-12">
        <header className="flex items-center justify-between">
          <MzLink href="/" className="text-lg font-semibold tracking-tight text-foreground">
            Seu<span className="text-primary">Mei</span>
          </MzLink>
          <MzLink href="/onboarding" className="text-sm text-muted-foreground hover:text-foreground">
            Não tem conta? <span className="font-medium text-foreground">Começar grátis</span>
          </MzLink>
        </header>

        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center">
          {step === 'email' ? (
            <form
              key="email"
              className="mz-rise flex flex-col gap-6"
              onSubmit={(e) => {
                e.preventDefault()
                send()
              }}
            >
              <div className="flex flex-col gap-2">
                <h1 className="text-balance text-3xl font-semibold tracking-tight text-foreground">Entrar no SeuMei</h1>
                <p className="text-pretty text-sm leading-relaxed text-muted-foreground">Sem senha. Enviamos um código de 6 números para o seu e-mail.</p>
              </div>
              <label className="flex flex-col gap-2">
                <span className="text-sm font-medium text-foreground">E-mail</span>
                <span className="relative flex items-center">
                  <Mail className="pointer-events-none absolute left-3.5 size-4 text-muted-foreground" aria-hidden="true" />
                  <input
                    type="email"
                    required
                    autoFocus
                    autoComplete="email"
                    spellCheck={false}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="voce@seunegocio.com.br"
                    className="h-12 w-full rounded-xl border border-border bg-card pl-10 pr-3 text-base text-foreground outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/20"
                  />
                </span>
              </label>
              {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
              <button type="submit" disabled={pending} className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-60">
                {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
                Receber código
                {pending ? null : <ArrowRight className="size-4" aria-hidden="true" />}
              </button>
            </form>
          ) : step === 'code' ? (
            <div key="code" className="mz-rise flex flex-col gap-6">
              <button type="button" onClick={() => setStep('email')} className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
                <ArrowLeft className="size-4" aria-hidden="true" /> Trocar e-mail
              </button>
              <div className="flex flex-col gap-2">
                <h1 className="text-balance text-3xl font-semibold tracking-tight text-foreground">Confira seu e-mail</h1>
                <p className="text-pretty text-sm leading-relaxed text-muted-foreground">
                  Digite o código enviado para <span className="font-medium text-foreground">{email}</span>. Ele vale por 10 minutos.
                </p>
              </div>
              <OtpInput value={code} onChange={setCode} onComplete={verify} invalid={Boolean(error)} disabled={pending} />
              <div aria-live="polite" className="min-h-5 text-sm">
                {pending ? (
                  <span className="inline-flex items-center gap-2 text-muted-foreground"><Loader2 className="size-4 animate-spin" aria-hidden="true" /> Verificando…</span>
                ) : error ? (
                  <span className="text-destructive">{error}</span>
                ) : null}
              </div>
              {devCode ? (
                <p className="rounded-xl border border-dashed border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                  Ambiente de testes, sem provedor de e-mail: seu código é <span className="font-mono font-semibold tracking-widest text-foreground">{devCode}</span>
                </p>
              ) : null}
              <button type="button" disabled={wait > 0 || pending} onClick={send} className="w-fit text-sm font-medium text-primary disabled:text-muted-foreground">
                {wait > 0 ? `Reenviar em ${wait}s` : 'Reenviar código'}
              </button>
            </div>
          ) : (
            <div key="done" className="mz-rise flex flex-col items-center gap-4 text-center">
              <span className="flex size-16 items-center justify-center rounded-full bg-primary/15 text-primary">
                <ShieldCheck className="size-8" aria-hidden="true" />
              </span>
              <h1 className="text-2xl font-semibold text-foreground">Tudo certo</h1>
              <p className="text-sm text-muted-foreground">Abrindo seu painel…</p>
            </div>
          )}
        </div>

        <footer className="text-xs text-muted-foreground">Ao entrar, você concorda com os Termos e a Política de Privacidade.</footer>
      </section>
    </main>
  )
}

function AuthVisual() {
  return (
    <aside className="relative hidden overflow-hidden border-r border-border bg-card lg:flex lg:flex-col lg:justify-between lg:p-12">
      <div className="nf-grid pointer-events-none absolute inset-0 opacity-70" aria-hidden="true" />
      <div className="pointer-events-none absolute -left-24 top-1/3 size-[28rem] rounded-full bg-primary/25 blur-[120px]" aria-hidden="true" />
      <p className="relative text-sm font-medium text-muted-foreground">ERP + CRM + Loja, num só lugar</p>
      <div className="relative flex flex-col gap-6">
        <div className="flex flex-col gap-3">
          {[
            { k: 'Vendas hoje', v: 'R$ 3.482,90', d: '+18%' },
            { k: 'Pedidos na loja', v: '27', d: '+6' },
            { k: 'Conversas no chat', v: '41', d: '+12' },
          ].map((m, i) => (
            <div key={m.k} className="mz-rise flex items-center justify-between rounded-2xl border border-border bg-background/70 px-5 py-4 backdrop-blur" style={{ animationDelay: `${120 * i}ms` }}>
              <span className="text-sm text-muted-foreground">{m.k}</span>
              <span className="flex items-baseline gap-3">
                <span className="font-mono text-lg font-semibold text-foreground">{m.v}</span>
                <span className="text-xs font-medium text-primary">{m.d}</span>
              </span>
            </div>
          ))}
        </div>
        <blockquote className="max-w-md text-pretty text-2xl font-medium leading-snug text-foreground">
          {'"Abro o SeuMei de manhã e já sei o que vender, o que repor e quem chamar."'}
        </blockquote>
      </div>
      <p className="relative text-xs text-muted-foreground">Acesso protegido por código de uso único</p>
    </aside>
  )
}
