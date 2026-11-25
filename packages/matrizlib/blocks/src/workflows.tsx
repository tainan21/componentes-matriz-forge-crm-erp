'use client'

import { AlertCircle, CheckCircle2, Download, FileSpreadsheet, GitCompareArrows, RotateCcw, Save, Upload, XCircle } from 'lucide-react'
import { type ReactNode, useId, useMemo, useRef, useState } from 'react'
import { Badge, Button, Checkbox, ChoiceCards, Progress, Select } from '@matriz/primitives'
import { cn, downloadCsv, parseCsv } from '@matriz/react-utils'
import { Callout, Stepper } from './layout'
import { Dialog } from './overlay'

/* ====================================================================== */
/* ImportWizard                                                           */
/* ====================================================================== */

export interface ImportField {
  id: string
  label: string
  required?: boolean
  /** Header aliases auto-mapped on upload (accent/case-insensitive). */
  aliases?: string[]
}

export type RowVerdict = { status: 'ok' } | { status: 'duplicate'; message: string } | { status: 'error'; message: string; field?: string }

export interface ImportResult {
  accepted: number
  skipped: number
  rejected: number
}

export interface ImportWizardProps {
  entity: string
  fields: ImportField[]
  sample: { fileName: string; rows: string[][] }
  validate: (row: Record<string, string>, index: number, all: Record<string, string>[]) => RowVerdict
  /** Receives only accepted rows. Must return the confirmed result from the repository. */
  onConfirm: (rows: Record<string, string>[], options: { duplicates: 'skip' | 'update' }) => ImportResult
  /** Extra content on the confirm step (e.g. consent warning). */
  confirmNotice?: ReactNode
  onDone?: () => void
}

const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()

export function ImportWizard({ entity, fields, sample, validate, onConfirm, confirmNotice, onDone }: ImportWizardProps) {
  const [step, setStep] = useState(0)
  const [file, setFile] = useState<{ name: string; rows: string[][] } | null>(null)
  const [mapping, setMapping] = useState<Record<string, string>>({})
  const [duplicates, setDuplicates] = useState<'skip' | 'update'>('skip')
  const [result, setResult] = useState<ImportResult | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const [running, setRunning] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const inputId = useId()

  const headers = file?.rows[0] ?? []
  const dataRows = useMemo(() => file?.rows.slice(1) ?? [], [file])

  const load = (name: string, rows: string[][]) => {
    if (rows.length < 2) {
      setFileError('O arquivo precisa de um cabeçalho e pelo menos uma linha.')
      return
    }
    setFileError(null)
    setFile({ name, rows })
    const auto: Record<string, string> = {}
    for (const f of fields) {
      const candidates = [f.label, f.id, ...(f.aliases ?? [])].map(norm)
      const idx = rows[0].findIndex((h) => candidates.includes(norm(h)))
      if (idx >= 0) auto[f.id] = String(idx)
    }
    setMapping(auto)
    setStep(1)
  }

  const mapped = useMemo(
    () =>
      dataRows.map((r) => {
        const o: Record<string, string> = {}
        for (const f of fields) o[f.id] = mapping[f.id] !== undefined && mapping[f.id] !== '' ? (r[Number(mapping[f.id])] ?? '').trim() : ''
        return o
      }),
    [dataRows, mapping, fields],
  )
  const verdicts = useMemo(() => mapped.map((r, i) => validate(r, i, mapped)), [mapped, validate])
  const counts = {
    ok: verdicts.filter((v) => v.status === 'ok').length,
    duplicate: verdicts.filter((v) => v.status === 'duplicate').length,
    error: verdicts.filter((v) => v.status === 'error').length,
  }
  const missingRequired = fields.filter((f) => f.required && (mapping[f.id] === undefined || mapping[f.id] === ''))

  const confirm = () => {
    setRunning(true)
    window.setTimeout(() => {
      const accepted = mapped.filter((_, i) => verdicts[i].status === 'ok' || (duplicates === 'update' && verdicts[i].status === 'duplicate'))
      setResult(onConfirm(accepted, { duplicates }))
      setRunning(false)
      setStep(3)
    }, 700)
  }

  const downloadRejected = () => {
    const rows = mapped
      .map((r, i) => ({ r, v: verdicts[i], line: i + 2 }))
      .filter((x) => x.v.status === 'error' || (duplicates === 'skip' && x.v.status === 'duplicate'))
      .map((x) => [x.line, ...fields.map((f) => x.r[f.id]), 'message' in x.v ? x.v.message : ''])
    downloadCsv(`rejeitados-${entity}`, ['linha', ...fields.map((f) => f.label), 'motivo'], rows)
  }

  return (
    <div className="flex flex-col gap-6">
      <Stepper steps={['Arquivo', 'Mapeamento', 'Prévia e validação', 'Resultado']} current={step} />

      {step === 0 && (
        <div className="flex flex-col gap-4">
          <label
            htmlFor={inputId}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              const f = e.dataTransfer.files[0]
              if (f) f.text().then((t) => load(f.name, parseCsv(t)))
            }}
            className="flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-input bg-card px-6 py-12 text-center transition-colors hover:border-foreground/50 has-focus-visible:outline-2"
          >
            <span className="flex size-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
              <Upload className="size-5" aria-hidden="true" />
            </span>
            <span className="font-display text-lg font-semibold">Arraste um CSV ou clique para escolher</span>
            <span className="max-w-md text-sm text-muted-foreground">Separador ; ou , detectado automaticamente. O arquivo é lido só no seu navegador — nada é enviado.</span>
            <input
              ref={inputRef}
              id={inputId}
              type="file"
              accept=".csv,text/csv"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) f.text().then((t) => load(f.name, parseCsv(t)))
              }}
            />
          </label>
          {fileError && <Callout tone="danger" icon={<XCircle aria-hidden="true" />} title="Arquivo rejeitado">{fileError}</Callout>}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-sunken/60 px-4 py-3 text-sm">
            <span className="flex items-center gap-2">
              <FileSpreadsheet className="size-4 text-muted-foreground" aria-hidden="true" />
              Sem arquivo à mão? Use <span className="font-medium">{sample.fileName}</span> com linhas válidas, duplicadas e inválidas.
            </span>
            <div className="flex gap-2">
              <Button size="sm" variant="ghost" icon={<Download aria-hidden="true" />} onClick={() => downloadCsv(sample.fileName, sample.rows[0], sample.rows.slice(1))}>
                Baixar modelo
              </Button>
              <Button size="sm" variant="ink" onClick={() => load(sample.fileName, sample.rows)}>
                Usar arquivo de exemplo
              </Button>
            </div>
          </div>
        </div>
      )}

      {step === 1 && file && (
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            <span className="font-medium text-foreground">{file.name}</span> · {dataRows.length} linhas · {headers.length} colunas. Confira para onde vai cada campo.
          </p>
          <div className="overflow-hidden rounded-xl border border-border">
            {fields.map((f) => (
              <div key={f.id} className="flex flex-col gap-2 border-b border-border px-4 py-3 last:border-0 sm:flex-row sm:items-center sm:justify-between">
                <span className="flex items-center gap-2 text-sm font-medium">
                  {f.label}
                  {f.required && <Badge tone="warning">obrigatório</Badge>}
                </span>
                <Select
                  aria-label={`Coluna para ${f.label}`}
                  size="sm"
                  className="sm:w-64"
                  value={mapping[f.id] ?? ''}
                  onChange={(e) => setMapping((m) => ({ ...m, [f.id]: e.target.value }))}
                  placeholder="Não importar"
                  options={headers.map((h, i) => ({ value: String(i), label: `${h} · ex.: ${dataRows[0]?.[i] ?? '—'}` }))}
                />
              </div>
            ))}
          </div>
          {missingRequired.length > 0 && (
            <Callout tone="warning" icon={<AlertCircle aria-hidden="true" />}>
              Mapeie {missingRequired.map((f) => f.label).join(', ')} para continuar.
            </Callout>
          )}
          <div className="flex justify-between gap-2">
            <Button variant="ghost" onClick={() => setStep(0)}>
              Trocar arquivo
            </Button>
            <Button variant="primary" disabled={missingRequired.length > 0} onClick={() => setStep(2)}>
              Validar linhas
            </Button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-3 gap-2">
            <Tally icon={<CheckCircle2 aria-hidden="true" />} tone="success" label="Prontas" value={counts.ok} />
            <Tally icon={<GitCompareArrows aria-hidden="true" />} tone="warning" label="Duplicadas" value={counts.duplicate} />
            <Tally icon={<XCircle aria-hidden="true" />} tone="danger" label="Com erro" value={counts.error} />
          </div>
          <div className="max-h-80 overflow-auto rounded-xl border border-border scrollbar-thin">
            <table className="w-full text-sm">
              <caption className="sr-only">Prévia da importação</caption>
              <thead className="sticky top-0 bg-card">
                <tr className="text-left text-xs text-muted-foreground">
                  <th scope="col" className="border-b border-border px-3 py-2">Linha</th>
                  {fields.slice(0, 4).map((f) => (
                    <th key={f.id} scope="col" className="border-b border-border px-3 py-2">
                      {f.label}
                    </th>
                  ))}
                  <th scope="col" className="border-b border-border px-3 py-2">Situação</th>
                </tr>
              </thead>
              <tbody>
                {mapped.map((r, i) => {
                  const v = verdicts[i]
                  return (
                    <tr key={i} className={cn(v.status === 'error' && 'bg-destructive/6', v.status === 'duplicate' && 'bg-warning/8')}>
                      <td className="tabular border-b border-border px-3 py-2 text-muted-foreground">{i + 2}</td>
                      {fields.slice(0, 4).map((f) => (
                        <td key={f.id} className={cn('max-w-40 truncate border-b border-border px-3 py-2', v.status === 'error' && v.field === f.id && 'font-medium text-destructive underline decoration-dotted')}>
                          {r[f.id] || <span className="text-muted-foreground">—</span>}
                        </td>
                      ))}
                      <td className="border-b border-border px-3 py-2">
                        {v.status === 'ok' ? <Badge tone="success" dot>Pronta</Badge> : <Badge tone={v.status === 'error' ? 'danger' : 'warning'} dot title={v.message}>{v.message}</Badge>}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {counts.duplicate > 0 && (
            <ChoiceCards<'skip' | 'update'>
              legend="O que fazer com duplicados"
              value={duplicates}
              onValueChange={setDuplicates}
              options={[
                { value: 'skip', label: 'Ignorar duplicados', description: 'Mantém o cadastro atual intacto. Recomendado.' },
                { value: 'update', label: 'Atualizar existentes', description: 'Sobrescreve campos preenchidos no arquivo.' },
              ]}
            />
          )}
          {confirmNotice}
          <div className="flex justify-between gap-2">
            <Button variant="ghost" onClick={() => setStep(1)}>
              Ajustar mapeamento
            </Button>
            <Button variant="primary" loading={running} disabled={counts.ok + (duplicates === 'update' ? counts.duplicate : 0) === 0} onClick={confirm}>
              Importar {counts.ok + (duplicates === 'update' ? counts.duplicate : 0)} {entity}
            </Button>
          </div>
          {running && <Progress value={66} label="Importando" />}
        </div>
      )}

      {step === 3 && result && (
        <div className="flex flex-col gap-4">
          <Callout tone={result.rejected > 0 ? 'warning' : 'success'} icon={<CheckCircle2 aria-hidden="true" />} title={`Importação concluída · ${result.accepted} ${entity} aceitos`}>
            Resultado confirmado pelo repositório de demonstração. Nada foi enviado para fora do navegador.
          </Callout>
          <div className="grid grid-cols-3 gap-2">
            <Tally icon={<CheckCircle2 aria-hidden="true" />} tone="success" label="Aceitas" value={result.accepted} />
            <Tally icon={<GitCompareArrows aria-hidden="true" />} tone="warning" label="Ignoradas" value={result.skipped} />
            <Tally icon={<XCircle aria-hidden="true" />} tone="danger" label="Rejeitadas" value={result.rejected} />
          </div>
          <div className="flex flex-wrap justify-between gap-2">
            <Button variant="ghost" icon={<Download aria-hidden="true" />} onClick={downloadRejected} disabled={result.rejected + result.skipped === 0}>
              Baixar linhas rejeitadas
            </Button>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                icon={<RotateCcw aria-hidden="true" />}
                onClick={() => {
                  setFile(null)
                  setResult(null)
                  setStep(0)
                }}
              >
                Nova importação
              </Button>
              {onDone && (
                <Button variant="ink" onClick={onDone}>
                  Ver {entity}
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function Tally({ icon, tone, label, value }: { icon: ReactNode; tone: 'success' | 'warning' | 'danger'; label: string; value: number }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-border bg-card px-3 py-2.5">
      <span className={cn('flex items-center gap-1.5 text-xs font-medium [&_svg]:size-3.5', tone === 'success' ? 'text-success' : tone === 'warning' ? 'text-warning' : 'text-destructive')}>
        {icon}
        {label}
      </span>
      <span className="tabular font-display text-2xl font-bold">{value}</span>
    </div>
  )
}

/* ====================================================================== */
/* ExportDialog                                                           */
/* ====================================================================== */

export interface ExportColumn {
  id: string
  label: string
  defaultOn?: boolean
  /** Sensitive columns (personal data) need an explicit opt-in. */
  sensitive?: boolean
}

export function ExportPanel({
  entity,
  columns,
  scopes,
  onExport,
}: {
  entity: string
  columns: ExportColumn[]
  scopes: { id: string; label: string; count: number }[]
  onExport: (columnIds: string[], scopeId: string) => void
}) {
  const [selected, setSelected] = useState<Set<string>>(() => new Set(columns.filter((c) => c.defaultOn !== false && !c.sensitive).map((c) => c.id)))
  const [scope, setScope] = useState(scopes[0]?.id ?? '')
  const [done, setDone] = useState(false)
  const count = scopes.find((s) => s.id === scope)?.count ?? 0
  return (
    <div className="flex flex-col gap-6">
      <ChoiceCards legend="Quais registros" value={scope} onValueChange={setScope} options={scopes.map((s) => ({ value: s.id, label: s.label, description: `${s.count} ${entity}` }))} />
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 flex w-full items-center justify-between gap-2 text-sm font-semibold">
          Colunas
          <span className="flex gap-1">
            <Button size="xs" variant="ghost" onClick={() => setSelected(new Set(columns.filter((c) => !c.sensitive).map((c) => c.id)))}>
              Todas
            </Button>
            <Button size="xs" variant="ghost" onClick={() => setSelected(new Set())}>
              Nenhuma
            </Button>
          </span>
        </legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {columns.map((c) => (
            <Checkbox
              key={c.id}
              checked={selected.has(c.id)}
              onCheckedChange={(on) =>
                setSelected((s) => {
                  const n = new Set(s)
                  if (on) n.add(c.id)
                  else n.delete(c.id)
                  return n
                })
              }
              label={c.label}
              description={c.sensitive ? 'Dado pessoal — inclua só se necessário.' : undefined}
              className="rounded-xl border border-border bg-card px-3 py-2.5"
            />
          ))}
        </div>
      </fieldset>
      {done && (
        <Callout tone="success" icon={<CheckCircle2 aria-hidden="true" />} title="CSV gerado no seu navegador">
          {count} {entity} · {selected.size} colunas. Exportação de demonstração, registrada na auditoria.
        </Callout>
      )}
      <div className="flex justify-end">
        <Button
          variant="primary"
          icon={<Download aria-hidden="true" />}
          disabled={selected.size === 0 || count === 0}
          onClick={() => {
            onExport(
              columns.filter((c) => selected.has(c.id)).map((c) => c.id),
              scope,
            )
            setDone(true)
          }}
        >
          Gerar CSV · {count} {entity}
        </Button>
      </div>
    </div>
  )
}

/* ====================================================================== */
/* RevisionConflictDialog & SaveBar                                       */
/* ====================================================================== */

export function RevisionConflictDialog({
  open,
  onOpenChange,
  fields,
  onKeepMine,
  onTakeTheirs,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  fields: { label: string; mine: ReactNode; theirs: ReactNode }[]
  onKeepMine: () => void
  onTakeTheirs: () => void
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      size="lg"
      title="Este registro mudou enquanto você editava"
      description="Outra pessoa salvou uma versão mais nova. Compare antes de decidir — nada foi perdido."
      footer={
        <>
          <Button variant="ghost" onClick={onTakeTheirs}>
            Usar a versão salva
          </Button>
          <Button variant="ink" onClick={onKeepMine}>
            Manter minhas alterações
          </Button>
        </>
      }
    >
      <div className="overflow-hidden rounded-xl border border-border">
        <div className="grid grid-cols-[1fr_1fr_1fr] bg-sunken text-xs font-semibold uppercase tracking-[0.1em] text-muted-foreground">
          <span className="px-3 py-2">Campo</span>
          <span className="px-3 py-2">Versão salva</span>
          <span className="px-3 py-2">Seu rascunho</span>
        </div>
        {fields.map((f) => (
          <div key={f.label} className="grid grid-cols-[1fr_1fr_1fr] border-t border-border text-sm">
            <span className="px-3 py-2.5 font-medium">{f.label}</span>
            <span className="px-3 py-2.5 text-muted-foreground">{f.theirs}</span>
            <span className="bg-primary/10 px-3 py-2.5 font-medium">{f.mine}</span>
          </div>
        ))}
      </div>
    </Dialog>
  )
}

/** Sticky unsaved-changes bar (ErpEditingGuard). */
export function SaveBar({
  dirty,
  saving,
  onSave,
  onDiscard,
  message = 'Alterações não salvas',
  saveLabel = 'Salvar alterações',
}: {
  dirty: boolean
  saving?: boolean
  onSave: () => void
  onDiscard: () => void
  message?: string
  saveLabel?: string
}) {
  if (!dirty) return null
  return (
    <div role="region" aria-label="Alterações pendentes" className="animate-fade-up sticky bottom-20 z-30 mx-auto flex w-full max-w-3xl flex-wrap items-center gap-3 rounded-2xl border-2 border-border-strong bg-popover px-4 py-2.5 shadow-hard-lg md:bottom-4">
      <span className="flex items-center gap-2 text-sm font-medium">
        <span className="size-2 animate-pulse rounded-full bg-warning" aria-hidden="true" />
        {message}
      </span>
      <div className="ml-auto flex gap-2">
        <Button variant="ghost" size="sm" onClick={onDiscard} disabled={saving}>
          Descartar
        </Button>
        <Button variant="primary" size="sm" onClick={onSave} loading={saving} icon={<Save aria-hidden="true" />}>
          {saveLabel}
        </Button>
      </div>
    </div>
  )
}
