import type { BusinessProfile } from './capabilities'

/** Which demo data set a company sees. Derived from the same profile the resolver uses. */
export type SeedProfile = 'cafe' | 'restaurant' | 'fashion' | 'beauty' | 'workshop' | 'other'

export const SEED_PROFILE_LABEL: Record<SeedProfile, string> = {
  cafe: 'Café e padaria',
  restaurant: 'Restaurante',
  fashion: 'Moda',
  beauty: 'Beleza',
  workshop: 'Oficina e manutenção',
  other: 'Comércio geral',
}

/** Bump when any seed pack changes so stored demo data is flagged as outdated. */
export const SEED_VERSION = 3

export function seedProfileFor(profile: Pick<BusinessProfile, 'businessType' | 'niche'>): SeedProfile {
  switch (profile.niche) {
    case 'CAFE':
    case 'BAKERY':
      return 'cafe'
    case 'RESTAURANT':
    case 'BURGER':
      return 'restaurant'
    case 'FASHION':
      return 'fashion'
    case 'BEAUTY':
      return 'beauty'
    case 'MAINTENANCE':
      return 'workshop'
    default:
      return profile.businessType === 'FOOD' ? 'cafe' : 'other'
  }
}
