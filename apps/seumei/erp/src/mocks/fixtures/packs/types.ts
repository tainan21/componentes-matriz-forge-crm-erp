import type { SeedProfile } from '@/domain/experience/seed-profile'
import type { AppNotification, Category, ProductionBatch, Purchase, Recipe, Supplier } from '../../types'
import type { IngredientSeed, ProductSeed } from '../catalog'

export interface SeedHelpers {
  at: (day: number, h: number, m?: number) => string
  minsAgo: (m: number) => string
}

export interface PurchaseSeed {
  id: string
  sup: string
  status: Purchase['status']
  day: number
  expect: number
  items: [ingredientId: string, quantity: number][]
  recv?: number
  note?: string
}

export type ProductionSeed = Pick<ProductionBatch, 'productId' | 'variantId' | 'quantity' | 'status' | 'stage' | 'assigneeId' | 'notes'> & {
  scheduled: [day: number, h: number, m?: number]
  /** Minutes ago it started, or a fixed day/hour start for finished batches. */
  started: number | [day: number, h: number, m?: number] | null
  finished: [day: number, h: number, m?: number] | null
}

/**
 * Everything in the demo company that depends on the kind of business.
 * The rest of the seed (orders, finance, cash, CRM) is generated from these lists.
 */
export interface SeedPack {
  profile: SeedProfile
  categories: Category[]
  suppliers: Omit<Supplier, 'createdAt'>[]
  ingredients: IngredientSeed[]
  products: ProductSeed[]
  recipes: Omit<Recipe, 'updatedAt' | 'revision'>[]
  /** Relative sales weight per product id; missing ids weigh 1. */
  weights: Record<string, number>
  purchases: PurchaseSeed[]
  losses: [ingredientId: string, quantity: number, reason: string, day: number][]
  count: { applied: { ingredientId: string; expected: number; counted: number; lot: string | null }[]; openName: string; open: string[] }
  stockRules: { alert: [name: string, ingredientId: string]; forecast: [name: string, ingredientId: string]; packaging: [name: string, ingredientId: string] }
  production: ProductionSeed[]
  /** Stock / production alerts specific to the business. */
  notifications: (h: SeedHelpers) => AppNotification[]
  fixedExpenses: [description: string, category: string, amountCents: number, day: number, status: 'confirmed' | 'scheduled' | 'pending'][]
  priceChange: { productId: string; label: string; detail: string }
  recipeEdit: { id: string; label: string; detail: string } | null
  archived: { id: string; label: string }
  draftProductName: string
  orderNotes: string[]
  customerNotes: [ana: string, felipe: string]
  tasks: { daniel: string; felipe: string; leo: string; paulo: string }
  campaigns: [name: string, objective: string, audience: string][]
  legalName: string
}
