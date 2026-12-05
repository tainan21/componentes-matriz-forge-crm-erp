import type { StoreSettings } from '@/mocks/types'

/** Operational data the storefront reads (never duplicates): it comes from the ERP "Loja" settings. */
export interface StoreInfo {
  name: string
  description: string | null
  whatsapp: string
  heroImage: string
  hours: StoreSettings['hours']
  acceptingOrders: boolean
  pickupEnabled: boolean
  pickupInstructions: string
  pickupAddress: string | null
  deliveryEnabled: boolean
  prepTimeMinutes: number
  /** Demonstrative flat fee: real zones/fees belong to the logistics integration. */
  deliveryFeeCents: number
  professionals: { id: string; name: string }[]
}
