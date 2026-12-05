import { SectionTabs } from '@matriz/blocks'

const LOOK_TABS = [
  { href: '/erp/settings/appearance', label: 'Tema' },
  { href: '/erp/settings/interface', label: 'Interface' },
]

export function LookTabs({ active }: { active: '/erp/settings/appearance' | '/erp/settings/interface' }) {
  return <SectionTabs items={LOOK_TABS} active={active} label="Aparência" />
}
