'use client'

import { BookOpen, Pencil, Plus, Search, ThumbsUp } from 'lucide-react'
import { useDeferredValue, useState } from 'react'
import type { Article } from '@/domain/crm/contracts'
import { suggestArticles } from '@/domain/crm/support'
import { relative } from '@/formatters'
import { useCrmActions, useCrmMaybe } from '@/mocks/crm-store'
import { useNow } from '@/mocks/store'
import { Dialog, PageHeader, PageLayout, Panel, useToast } from '@matriz/blocks'
import { Badge, Button, EmptyState, Field, Input, SegmentedControl, Textarea } from '@matriz/primitives'

export function CrmKnowledge() {
  const crm = useCrmMaybe()
  const now = useNow(60_000)
  const [query, setQuery] = useState('')
  const q = useDeferredValue(query).trim()
  const [editing, setEditing] = useState<Article | 'new' | null>(null)
  if (!crm) return null
  const articles = crm.articles ?? []
  const rows = q ? suggestArticles(articles, q, { limit: 50 }) : [...articles].sort((a, b) => b.helpful - a.helpful)
  const categories = [...new Set(rows.map((a) => a.category))]

  return (
    <PageLayout>
      <PageHeader
        title="Base de conhecimento"
        description="Respostas prontas para a equipe. As públicas também podem ser usadas pela IA no atendimento."
        actions={
          <Button variant="primary" icon={<Plus aria-hidden="true" />} onClick={() => setEditing('new')}>
            Novo artigo
          </Button>
        }
      />
      <label className="relative flex max-w-md items-center">
        <span className="sr-only">Buscar na base</span>
        <Search className="pointer-events-none absolute left-3 size-4 text-muted-foreground" aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar: atraso, troca, Pix…"
          className="h-10 w-full rounded-xl border border-input bg-card pl-9 pr-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
        />
      </label>
      {rows.length === 0 ? (
        <EmptyState icon={BookOpen} title="Nada encontrado" description="Tente outra palavra ou escreva um artigo novo." />
      ) : (
        categories.map((cat) => (
          <Panel key={cat} title={cat}>
            <ul className="flex flex-col divide-y divide-border">
              {rows
                .filter((a) => a.category === cat)
                .map((a) => (
                  <li key={a.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:gap-4">
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <h3 className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                        {a.title}
                        <Badge tone={a.visibility === 'public' ? 'success' : 'neutral'}>{a.visibility === 'public' ? 'Público' : 'Interno'}</Badge>
                      </h3>
                      <p className="text-pretty text-sm leading-relaxed text-muted-foreground">{a.body}</p>
                      <p className="flex items-center gap-1 text-xs text-muted-foreground">
                        <ThumbsUp className="size-3.5" aria-hidden="true" />
                        {`Usado ${a.helpful} vez${a.helpful === 1 ? '' : 'es'} · atualizado ${relative(a.updatedAt, now)}`}
                      </p>
                    </div>
                    <Button variant="ghost" size="sm" icon={<Pencil aria-hidden="true" />} onClick={() => setEditing(a)}>
                      Editar
                    </Button>
                  </li>
                ))}
            </ul>
          </Panel>
        ))
      )}
      {editing && <ArticleDialog article={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </PageLayout>
  )
}

function ArticleDialog({ article, onClose }: { article: Article | null; onClose: () => void }) {
  const actions = useCrmActions()
  const { toast } = useToast()
  const [form, setForm] = useState({ title: article?.title ?? '', category: article?.category ?? '', body: article?.body ?? '', visibility: article?.visibility ?? ('internal' as 'public' | 'internal') })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const submit = () => {
    if (!actions) return
    const r = actions.saveArticle(form, article?.id)
    if (!r.ok) return setErrors(r.fieldErrors)
    toast({ title: article ? 'Artigo atualizado' : 'Artigo criado', description: form.title.trim(), tone: 'success' })
    onClose()
  }
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={article ? 'Editar artigo' : 'Novo artigo'}
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={submit}>
            Salvar
          </Button>
        </>
      }
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <Field label="Título" error={errors.title}>
          <Input value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} autoFocus />
        </Field>
        <Field label="Categoria" error={errors.category}>
          <Input value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} placeholder="Ex.: Entrega" />
        </Field>
        <Field label="Resposta" error={errors.body}>
          <Textarea value={form.body} onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))} className="min-h-32" />
        </Field>
        <SegmentedControl
          label="Quem pode ver"
          value={form.visibility}
          onValueChange={(v) => setForm((f) => ({ ...f, visibility: v }))}
          options={[
            { value: 'internal', label: 'Só a equipe' },
            { value: 'public', label: 'Público (pode ir ao cliente)' },
          ]}
        />
      </form>
    </Dialog>
  )
}
