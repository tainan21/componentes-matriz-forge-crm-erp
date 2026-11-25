import type { OnboardingMode } from '@/domain/onboarding/contracts'
import type { Draft } from '../draft'

export interface SceneProps {
  draft: Draft
  mode: OnboardingMode
  errors: Record<string, string>
  onChange: (patch: Partial<Draft>) => void
}
