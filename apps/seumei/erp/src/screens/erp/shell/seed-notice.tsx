'use client'

import { RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { SEED_PROFILE_LABEL } from '@/domain/experience/seed-profile'
import { useErpActions, useSeedNotice } from '@/mocks/store'
import { Callout, ConfirmDialog, useToast } from '@matriz/blocks'
import { Button } from '@matriz/primitives'

/** Shown once per demo-pack version when the stored example data is older or from another profile. */
export function SeedNotice() {
  const { outdated, expected, current } = useSeedNotice()
  const actions = useErpActions()
  const { toast } = useToast()
  const [confirming, setConfirming] = useState(false)

  if (!outdated) return null

  const reason =
    current && current !== expected
      ? `Os dados de exemplo salvos são de ${SEED_PROFILE_LABEL[current]}, mas o seu negócio é ${SEED_PROFILE_LABEL[expected]}.`
      : `Há uma versão nova dos dados de exemplo para ${SEED_PROFILE_LABEL[expected]}.`

  const apply = () => {
    const kept = actions.refreshSeed()
    const token = actions.undoToken()
    setConfirming(false)
    toast({
      tone: 'success',
      title: 'Dados de exemplo atualizados',
      description: kept > 0 ? `${kept} registro(s) criado(s) por você foram mantidos.` : 'Nenhum registro seu precisou ser mantido.',
      action: { label: 'Desfazer', onClick: () => actions.undo(token) },
    })
  }

  return (
    <>
      <Callout
        tone="info"
        icon={<RefreshCw aria-hidden="true" />}
        title="Atualizar dados de exemplo"
        className="mx-4 mt-4 md:mx-8"
      >
        <span className="text-pretty">{reason} O que você criou (produtos, pedidos, clientes, lançamentos) continua salvo.</span>
        <span className="mt-2 flex flex-wrap gap-2">
          <Button size="sm" onClick={() => setConfirming(true)}>
            Atualizar dados de exemplo
          </Button>
          <Button size="sm" variant="ghost" onClick={actions.dismissSeedNotice}>
            Manter como está
          </Button>
        </span>
      </Callout>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Atualizar dados de exemplo?"
        description="Os registros de exemplo serão trocados pela versão nova. Tudo o que você criou é mantido. Ajustes feitos em registros de exemplo voltam ao padrão. Você pode desfazer logo em seguida."
        confirmLabel="Atualizar"
        onConfirm={apply}
      />
    </>
  )
}
