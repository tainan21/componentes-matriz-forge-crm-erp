import { Skeleton } from '@matriz/primitives'
import { cn } from '@matriz/react-utils'

/**
 * Context-shaped loading placeholders. Each mirrors the real layout it stands in for,
 * so the page does not jump when content arrives. Announced once via the wrapper.
 */

function Loading({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className={cn('flex flex-col gap-6', className)}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  )
}

export function PageHeaderSkeleton({ actions = 1 }: { actions?: number }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <div className="flex gap-2">
        {Array.from({ length: actions }, (_, i) => (
          <Skeleton key={i} className="h-10 w-28 rounded-(--control-radius,0.75rem)" />
        ))}
      </div>
    </div>
  )
}

export function TableSkeleton({ rows = 8, columns = 5, toolbar = true }: { rows?: number; columns?: number; toolbar?: boolean }) {
  return (
    <div className="flex flex-col gap-3">
      {toolbar && (
        <div className="flex flex-wrap items-center gap-2">
          <Skeleton className="h-10 w-full max-w-xs" />
          <Skeleton className="h-10 w-24" />
          <Skeleton className="h-10 w-24" />
        </div>
      )}
      <div className="overflow-hidden rounded-(--card-radius,1rem) border border-border bg-card">
        <div className="flex gap-4 border-b border-border px-4 py-3">
          {Array.from({ length: columns }, (_, c) => (
            <Skeleton key={c} className={cn('h-3', c === 0 ? 'w-40' : 'w-20', c > 2 && 'hidden md:block')} />
          ))}
        </div>
        {Array.from({ length: rows }, (_, r) => (
          <div key={r} className="flex items-center gap-4 border-b border-border px-4 py-3.5 last:border-b-0">
            <Skeleton className="size-8 shrink-0 rounded-full" />
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <Skeleton className="h-3.5" style={{ width: `${55 + ((r * 13) % 35)}%` }} />
              <Skeleton className="h-3 w-1/3" />
            </div>
            {Array.from({ length: Math.max(0, columns - 2) }, (_, c) => (
              <Skeleton key={c} className={cn('h-3.5 w-16', c > 0 && 'hidden md:block')} />
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

export function StatCardsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex flex-col gap-3 rounded-(--card-radius,1rem) border border-border bg-card p-4">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-7 w-28" />
          <Skeleton className="h-3 w-16" />
        </div>
      ))}
    </div>
  )
}

export function ChartSkeleton({ height = 240 }: { height?: number }) {
  return (
    <div className="flex flex-col gap-4 rounded-(--card-radius,1rem) border border-border bg-card p-4">
      <div className="flex items-center justify-between">
        <Skeleton className="h-4 w-36" />
        <Skeleton className="h-8 w-28" />
      </div>
      <div className="flex items-end gap-2" style={{ height }}>
        {Array.from({ length: 12 }, (_, i) => (
          <Skeleton key={i} className="flex-1 rounded-md" style={{ height: `${30 + ((i * 37) % 65)}%` }} />
        ))}
      </div>
    </div>
  )
}

export function CardGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex flex-col gap-3 rounded-(--card-radius,1rem) border border-border bg-card p-4">
          <Skeleton className="size-12 rounded-xl" />
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-3 w-1/3" />
          <Skeleton className="mt-2 h-4 w-20" />
        </div>
      ))}
    </div>
  )
}

export function FormSkeleton({ fields = 5 }: { fields?: number }) {
  return (
    <div className="flex flex-col gap-5 rounded-(--card-radius,1rem) border border-border bg-card p-5">
      {Array.from({ length: fields }, (_, i) => (
        <div key={i} className="flex flex-col gap-2">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-11 w-full" />
        </div>
      ))}
      <div className="flex justify-end gap-2">
        <Skeleton className="h-10 w-24" />
        <Skeleton className="h-10 w-32" />
      </div>
    </div>
  )
}

export function DetailSkeleton() {
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-4 rounded-(--card-radius,1rem) border border-border bg-card p-5">
          <Skeleton className="size-14 rounded-full" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-3 w-32" />
          </div>
        </div>
        <ListSkeleton rows={5} />
      </div>
      <div className="flex flex-col gap-3 rounded-(--card-radius,1rem) border border-border bg-card p-5">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="flex justify-between gap-3">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-3 w-24" />
          </div>
        ))}
      </div>
    </div>
  )
}

export function ListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="flex flex-col divide-y divide-border rounded-(--card-radius,1rem) border border-border bg-card">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 p-4">
          <Skeleton className="size-9 shrink-0 rounded-full" />
          <div className="flex flex-1 flex-col gap-1.5">
            <Skeleton className="h-3.5" style={{ width: `${45 + ((i * 17) % 40)}%` }} />
            <Skeleton className="h-3 w-1/4" />
          </div>
          <Skeleton className="h-6 w-16 rounded-full" />
        </div>
      ))}
    </div>
  )
}

export function ConversationSkeleton() {
  return (
    <div className="grid min-h-[60vh] gap-0 overflow-hidden rounded-(--card-radius,1rem) border border-border bg-card md:grid-cols-[18rem_1fr]">
      <div className="hidden flex-col gap-1 border-r border-border p-2 md:flex">
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} className="flex items-center gap-3 rounded-lg p-2">
            <Skeleton className="size-9 shrink-0 rounded-full" />
            <div className="flex flex-1 flex-col gap-1.5">
              <Skeleton className="h-3 w-2/3" />
              <Skeleton className="h-3 w-full" />
            </div>
          </div>
        ))}
      </div>
      <div className="flex flex-col justify-end gap-3 p-4">
        {[60, 40, 70, 35, 55].map((w, i) => (
          <Skeleton key={i} className={cn('h-10 rounded-2xl', i % 2 ? 'self-end' : 'self-start')} style={{ width: `${w}%` }} />
        ))}
        <Skeleton className="mt-2 h-12 w-full rounded-2xl" />
      </div>
    </div>
  )
}

export function BoardSkeleton({ columns = 4 }: { columns?: number }) {
  return (
    <div className="flex gap-3 overflow-hidden">
      {Array.from({ length: columns }, (_, c) => (
        <div key={c} className="flex w-72 shrink-0 flex-col gap-2 rounded-(--card-radius,1rem) border border-border bg-muted/40 p-3">
          <Skeleton className="h-4 w-28" />
          {Array.from({ length: 3 - (c % 2) }, (_, i) => (
            <div key={i} className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3">
              <Skeleton className="h-3.5 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

export function SettingsSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      {Array.from({ length: 3 }, (_, s) => (
        <div key={s} className="flex flex-col gap-4 rounded-(--card-radius,1rem) border border-border bg-card p-5">
          <Skeleton className="h-4 w-40" />
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="flex items-center justify-between gap-4">
              <div className="flex flex-col gap-1.5">
                <Skeleton className="h-3.5 w-44" />
                <Skeleton className="h-3 w-64 max-w-full" />
              </div>
              <Skeleton className="h-6 w-11 rounded-full" />
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

/* ---------- Page-level compositions used by loading.tsx ---------- */

export function TablePageSkeleton({ label = 'Carregando lista' }: { label?: string }) {
  return (
    <Loading label={label}>
      <PageHeaderSkeleton actions={2} />
      <TableSkeleton />
    </Loading>
  )
}

export function DashboardPageSkeleton({ label = 'Carregando painel' }: { label?: string }) {
  return (
    <Loading label={label}>
      <PageHeaderSkeleton />
      <StatCardsSkeleton />
      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <ChartSkeleton />
        <ListSkeleton rows={4} />
      </div>
    </Loading>
  )
}

export function DetailPageSkeleton({ label = 'Carregando detalhes' }: { label?: string }) {
  return (
    <Loading label={label}>
      <PageHeaderSkeleton actions={2} />
      <DetailSkeleton />
    </Loading>
  )
}

export function FormPageSkeleton({ label = 'Carregando formulário' }: { label?: string }) {
  return (
    <Loading label={label}>
      <PageHeaderSkeleton actions={0} />
      <FormSkeleton />
    </Loading>
  )
}

export function SettingsPageSkeleton({ label = 'Carregando configurações' }: { label?: string }) {
  return (
    <Loading label={label}>
      <PageHeaderSkeleton actions={0} />
      <SettingsSkeleton />
    </Loading>
  )
}

export function ConversationPageSkeleton({ label = 'Carregando conversas' }: { label?: string }) {
  return (
    <Loading label={label}>
      <PageHeaderSkeleton actions={1} />
      <ConversationSkeleton />
    </Loading>
  )
}

export function BoardPageSkeleton({ label = 'Carregando funil' }: { label?: string }) {
  return (
    <Loading label={label}>
      <PageHeaderSkeleton actions={2} />
      <BoardSkeleton />
    </Loading>
  )
}

export function CatalogPageSkeleton({ label = 'Carregando catálogo' }: { label?: string }) {
  return (
    <Loading label={label}>
      <PageHeaderSkeleton actions={1} />
      <CardGridSkeleton />
    </Loading>
  )
}
