import { z } from 'zod'
import { AssetUrlSchema } from '@/domain/onboarding/contracts'

export const MAX_PRODUCT_IMAGES = 8

/** Mirrors SeuMei ProductImage: ordered by `position`, each with its own alt text. */
export const ProductImageSchema = z.object({
  url: AssetUrlSchema,
  alt: z.string().trim().max(140, 'Use no máximo 140 caracteres.').default(''),
  position: z.number().int().nonnegative(),
})
export type ProductImage = z.infer<typeof ProductImageSchema>

export const ProductInputSchema = z.object({
  name: z.string().trim().min(2, 'O nome precisa de pelo menos 2 caracteres.').max(80, 'Use no máximo 80 caracteres.'),
  priceCents: z.number().int('Preço inválido.').nonnegative('O preço não pode ser negativo.').max(100_000_000, 'Preço muito alto.'),
  description: z.string().trim().max(500, 'Use no máximo 500 caracteres.').default(''),
  images: z.array(ProductImageSchema).max(MAX_PRODUCT_IMAGES, `Até ${MAX_PRODUCT_IMAGES} fotos por produto.`).default([]),
})
export type ProductInput = z.input<typeof ProductInputSchema>

export interface Product {
  id: string
  companyId: string
  name: string
  priceCents: number
  description: string
  images: ProductImage[]
  createdAt: string
}

/** Positions are always 0..n-1 in display order, whatever the client sent. */
export function normalizeImages(images: ProductImage[]): ProductImage[] {
  return [...images].sort((a, b) => a.position - b.position).map((img, position) => ({ ...img, position }))
}

export function formatPrice(cents: number, currency = 'BRL'): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency }).format(cents / 100)
}
