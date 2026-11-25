import type { Product } from '@/domain/catalog/products'
import type { ActionResult, OnboardingSnapshot } from './contracts'
import { OnboardingConflictError, upgradeSnapshot } from './domain'

/**
 * Persistence port. The real SeuMei adapter maps this onto Company,
 * CompanyOnboarding, StorePublication and Product/ProductImage rows inside one transaction.
 */
export interface OnboardingRepository {
  load(companyId: string): OnboardingSnapshot | null
  /** Optimistic concurrency: rejects when stored version !== expectedVersion. */
  save(companyId: string, next: OnboardingSnapshot, expectedVersion: number): void
  findStoreSlugOwner(storeSlug: string): string | null
  getIdempotent(companyId: string, key: string): ActionResult | undefined
  putIdempotent(companyId: string, key: string, result: ActionResult): void
  listProducts(companyId: string): Product[]
  saveProduct(product: Product): void
}

export const RESERVED_STORE_SLUGS = new Set(['admin', 'api', 'loja', 'seumei', 'erp', 'hub', 'app', 'www'])

export function createMemoryRepository(): OnboardingRepository {
  const rows = new Map<string, OnboardingSnapshot>()
  const idempotency = new Map<string, ActionResult>()
  const products = new Map<string, Product[]>()

  return {
    load(companyId) {
      const row = rows.get(companyId)
      return row ? upgradeSnapshot(structuredClone(row)) : null
    },
    save(companyId, next, expectedVersion) {
      if (next.company.id !== companyId) throw new Error('Tenant mismatch')
      const current = rows.get(companyId)
      const currentVersion = current?.onboarding.version ?? -1
      if (current && currentVersion !== expectedVersion) throw new OnboardingConflictError(currentVersion)
      rows.set(companyId, structuredClone(next))
    },
    findStoreSlugOwner(storeSlug) {
      if (RESERVED_STORE_SLUGS.has(storeSlug)) return '__reserved__'
      for (const [id, row] of rows) if (row.store.storeSlug === storeSlug) return id
      return null
    },
    getIdempotent(companyId, key) {
      return idempotency.get(`${companyId}:${key}`)
    },
    putIdempotent(companyId, key, result) {
      idempotency.set(`${companyId}:${key}`, result)
    },
    listProducts(companyId) {
      return structuredClone(products.get(companyId) ?? [])
    },
    saveProduct(product) {
      const list = products.get(product.companyId) ?? []
      products.set(product.companyId, [...list.filter((p) => p.id !== product.id), structuredClone(product)])
    },
  }
}

const globalForRepo = globalThis as unknown as { __seumeiOnboardingRepoV3?: OnboardingRepository }
export const repository: OnboardingRepository = (globalForRepo.__seumeiOnboardingRepoV3 ??= createMemoryRepository())
