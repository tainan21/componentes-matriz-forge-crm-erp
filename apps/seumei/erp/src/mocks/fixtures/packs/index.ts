import type { SeedProfile } from '@/domain/experience/seed-profile'
import { BEAUTY_PACK } from './beauty'
import { CAFE_PACK } from './cafe'
import { FASHION_PACK } from './fashion'
import { OTHER_PACK } from './other'
import { RESTAURANT_PACK } from './restaurant'
import type { SeedPack } from './types'
import { WORKSHOP_PACK } from './workshop'

export const SEED_PACKS: Record<SeedProfile, SeedPack> = {
  cafe: CAFE_PACK,
  restaurant: RESTAURANT_PACK,
  fashion: FASHION_PACK,
  beauty: BEAUTY_PACK,
  workshop: WORKSHOP_PACK,
  other: OTHER_PACK,
}

export type { SeedPack } from './types'
