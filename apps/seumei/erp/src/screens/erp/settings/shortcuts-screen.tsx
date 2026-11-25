'use client'

import { Keyboard } from 'lucide-react'
import { GLOBAL_SHORTCUTS, GO_SHORTCUTS } from '@/domain/experience/shortcuts'
import { useShellLook } from '@/screens/erp/shell/appearance'
import { useExperience } from '@/screens/erp/shell/experience'
import { SettingsFrame } from '@/screens/erp/system/settings-screen'
import { Callout, Panel } from '@matriz/blocks'
import { Switch } from '@matriz/primitives'

function Keys({ keys }: { keys: string[] }) {
  return (
    <span className="flex shrink-0 items-center gap-1">
      {keys.map((k, i) => (
        <kbd key={`${k}-${i}`} className="min-w-6 rounded-md border border-border border-b-2 bg-card px-1.5 py-0.5 text-center font-mono text-xs font-semibold">
          {k}
        </kbd>
      ))}
    </span>
  )
}

export function ShortcutsScreen() {
  const { look, set } = useShellLook()
  const { experience } = useExperience()
  const go = GO_SHORTCUTS.map((s) => ({ ...s, available: s.requires === null || experience.has(s.requires) }))
  const groups = [...new Set(GLOBAL_SHORTCUTS.map((s) => s.group))]

  return (
    <SettingsFrame active="shortcuts" title="Atalhos de teclado" description="Faça o dia render sem tirar a mão do teclado. Os atalhos não disparam enquanto você digita em um campo.">
      <Callout tone="info" icon={<Keyboard aria-hidden="true" />} title="Dica rápida">
        Aperte <Keys keys={['?']} /> em qualquer tela para ver esta lista, ou <Keys keys={['G']} /> para ver para onde dá para ir.
      </Callout>
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Sempre disponíveis">
          <div className="flex flex-col gap-5">
            {groups.map((g) => (
              <div key={g} className="flex flex-col gap-1">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">{g}</p>
                <ul className="flex flex-col divide-y divide-border">
                  {GLOBAL_SHORTCUTS.filter((s) => s.group === g).map((s) => (
                    <li key={s.label} className="flex items-center justify-between gap-3 py-2 text-sm">
                      {s.label}
                      <Keys keys={s.keys} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Panel>
        <Panel
          title="Ir para (G + letra)"
          description="Aperte G, solte, e aperte a letra. Um lembrete aparece na tela enquanto espera."
          actions={<Switch size="sm" checked={look.sequences} onCheckedChange={(v) => set({ sequences: v })} label="Ligado" />}
        >
          <ul className="flex flex-col divide-y divide-border">
            {go.map((s) => (
              <li key={s.key} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className={s.available ? '' : 'text-muted-foreground line-through decoration-foreground/30'}>
                  {s.label}
                  {!s.available && <span className="sr-only"> (indisponível no seu negócio)</span>}
                </span>
                <Keys keys={['G', s.key.toUpperCase()]} />
              </li>
            ))}
          </ul>
          {!look.sequences && <p className="mt-3 text-sm text-muted-foreground">Desligado: a tecla G volta a não fazer nada. Útil se você usa leitor de tela com navegação por letras.</p>}
        </Panel>
      </div>
    </SettingsFrame>
  )
}
