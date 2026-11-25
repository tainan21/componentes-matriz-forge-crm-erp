'use client'

import { useRouter } from 'next/navigation'
import { GLOBAL_SHORTCUTS, GO_SHORTCUTS } from '@/domain/experience/shortcuts'
import { Dialog } from '@matriz/blocks'
import { MzLink, useHotkey } from '@matriz/react-utils'
import { ShortcutList } from '@matriz/ui'
import { useShellLook } from '@/screens/suite/appearance'
import { useExperience } from '@/screens/suite/experience'

export function ShortcutsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const router = useRouter()
  const { experience } = useExperience()
  const { look } = useShellLook()
  useHotkey('n', () => router.push('/erp/orders/new'))
  const go = GO_SHORTCUTS.filter((s) => s.requires === null || experience.has(s.requires))
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Atalhos de teclado" description="Funcionam em qualquer tela, menos quando você está digitando em um campo." size="lg">
      <div className="grid gap-6 md:grid-cols-2">
        <ShortcutList items={GLOBAL_SHORTCUTS.map((s) => ({ keys: s.keys, label: s.label }))} />
        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold">{look.sequences ? 'Ir para: G, depois a letra' : 'Sequências G desligadas'}</p>
          {look.sequences ? (
            <ShortcutList items={go.map((s) => ({ keys: ['G', s.key.toUpperCase()], label: s.label }))} />
          ) : (
            <p className="text-sm text-muted-foreground">Ligue em Configurações → Atalhos de teclado.</p>
          )}
          <MzLink href="/erp/settings/shortcuts" onClick={() => onOpenChange(false)} className="mt-1 text-sm font-medium underline underline-offset-4">
            Ajustar atalhos
          </MzLink>
        </div>
      </div>
    </Dialog>
  )
}
