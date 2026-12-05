'use client'

import { FileIcon, RotateCcw, UploadCloud, X } from 'lucide-react'
import { type DragEvent, useEffect, useId, useRef, useState } from 'react'
import { cn } from '@matriz/react-utils'

export type UploadStatus = 'uploading' | 'done' | 'error'
export interface UploadItem {
  id: string
  name: string
  size: number
  type: string
  previewUrl?: string
  progress: number
  status: UploadStatus
}

export interface BlobUploaderProps {
  label?: string
  hint?: string
  accept?: string
  maxSizeMb?: number
  multiple?: boolean
  /** Visual-only simulation: every Nth file fails so error/retry states are visible. 0 disables. */
  failEvery?: number
  /** Fires whenever the list changes (added, progressed, finished, removed). */
  onItemsChange?: (items: UploadItem[]) => void
  className?: string
}

const formatSize = (b: number) => (b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`)

/**
 * BlobUploader — Vercel Blob-style upload surface (drop zone + list with progress, preview, error, retry).
 * Front-end only: progress is simulated. Swap `simulate` for a real `upload()` call when a backend exists.
 */
export function BlobUploader({ label = 'Arquivos', hint, accept = 'image/*,application/pdf', maxSizeMb = 8, multiple = true, failEvery = 4, onItemsChange, className }: BlobUploaderProps) {
  const [items, setItems] = useState<UploadItem[]>([])
  const notify = useRef(onItemsChange)
  notify.current = onItemsChange
  useEffect(() => {
    notify.current?.(items)
  }, [items])
  const [over, setOver] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const count = useRef(0)
  const id = useId()

  function patch(itemId: string, p: Partial<UploadItem>) {
    setItems((all) => all.map((i) => (i.id === itemId ? { ...i, ...p } : i)))
  }

  function simulate(itemId: string, fail: boolean) {
    let progress = 0
    const timer = setInterval(() => {
      progress = Math.min(100, progress + 8 + Math.random() * 18)
      if (fail && progress > 55) {
        clearInterval(timer)
        patch(itemId, { status: 'error', progress: 55 })
        return
      }
      patch(itemId, { progress, status: progress >= 100 ? 'done' : 'uploading' })
      if (progress >= 100) clearInterval(timer)
    }, 180)
  }

  function add(files: FileList | null) {
    if (!files) return
    const next = Array.from(files).map((f) => {
      count.current += 1
      const tooBig = f.size > maxSizeMb * 1024 * 1024
      const item: UploadItem = {
        id: `${Date.now()}-${count.current}`,
        name: f.name,
        size: f.size,
        type: f.type,
        previewUrl: f.type.startsWith('image/') ? URL.createObjectURL(f) : undefined,
        progress: 0,
        status: tooBig ? 'error' : 'uploading',
      }
      if (!tooBig) simulate(item.id, failEvery > 0 && count.current % failEvery === 0)
      return item
    })
    setItems((all) => [...next, ...all])
  }

  function remove(item: UploadItem) {
    if (item.previewUrl) URL.revokeObjectURL(item.previewUrl)
    setItems((all) => all.filter((i) => i.id !== item.id))
  }

  function onDrop(e: DragEvent) {
    e.preventDefault()
    setOver(false)
    add(e.dataTransfer.files)
  }

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      <label
        htmlFor={id}
        onDragOver={(e) => {
          e.preventDefault()
          setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
        data-glow={over ? 'line' : undefined}
        className={cn(
          'flex cursor-pointer flex-col items-center gap-2 rounded-2xl border border-dashed px-6 py-8 text-center transition-colors',
          'has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary',
          over ? 'mz-glow border-transparent bg-primary/[0.06]' : 'border-border bg-card hover:border-primary/40',
        )}
      >
        <UploadCloud className="size-6 text-muted-foreground" aria-hidden="true" />
        <span className="text-sm font-medium">
          {label}: <span className="text-primary underline-offset-4 group-hover:underline">escolha</span> ou arraste aqui
        </span>
        <span className="text-xs text-muted-foreground">{hint ?? `Até ${maxSizeMb} MB por arquivo`}</span>
        <input ref={inputRef} id={id} type="file" accept={accept} multiple={multiple} className="sr-only" onChange={(e) => add(e.target.files)} />
      </label>

      {items.length > 0 && (
        <ul className="flex flex-col gap-2" aria-live="polite">
          {items.map((item) => (
            <li key={item.id} className="flex items-center gap-3 rounded-xl border border-border bg-card p-2.5">
              {item.previewUrl ? (
                <img src={item.previewUrl || '/placeholder.svg'} alt="" className="size-10 shrink-0 rounded-lg object-cover" />
              ) : (
                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-muted">
                  <FileIcon className="size-4 text-muted-foreground" aria-hidden="true" />
                </span>
              )}
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="flex items-center justify-between gap-2 text-sm">
                  <span className="truncate font-medium">{item.name}</span>
                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                    {item.status === 'error' ? (item.size > maxSizeMb * 1024 * 1024 ? 'Muito grande' : 'Falhou') : item.status === 'done' ? formatSize(item.size) : `${Math.round(item.progress)}%`}
                  </span>
                </span>
                <span className="h-1 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={Math.round(item.progress)} aria-valuemin={0} aria-valuemax={100} aria-label={`Envio de ${item.name}`}>
                  <span
                    className={cn('block h-full rounded-full transition-[width] duration-(--motion-base)', item.status === 'error' ? 'bg-destructive' : item.status === 'done' ? 'bg-success' : 'bg-primary')}
                    style={{ width: `${item.status === 'done' ? 100 : item.progress}%` }}
                  />
                </span>
              </span>
              {item.status === 'error' && item.size <= maxSizeMb * 1024 * 1024 && (
                <button
                  type="button"
                  onClick={() => {
                    patch(item.id, { status: 'uploading', progress: 0 })
                    simulate(item.id, false)
                  }}
                  className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  aria-label={`Tentar enviar ${item.name} de novo`}
                >
                  <RotateCcw className="size-4" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={() => remove(item)}
                className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                aria-label={`Remover ${item.name}`}
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
