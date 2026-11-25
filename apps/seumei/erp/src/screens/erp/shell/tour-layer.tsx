'use client'

import { ArrowRight, PartyPopper, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { usePathname, useRouter } from 'next/navigation'
import { installedApps } from '@/domain/apps/installed'
import { AssemblySequence } from './assembly'
import { Dialog, TourRunner } from '@matriz/blocks'
import { Button } from '@matriz/primitives'
import { useExperience } from '@/screens/suite/experience'

/** First-run layer: assembly narrative → tour invitation → guided tour → Início farewell. */
export function TourLayer() {
  const router = useRouter()
  const { snapshot, phase, tourSteps, startTour, finishTour, markFirstEntry, celebrate, dismissCelebration, home } = useExperience()
  const modules = snapshot.setup.modules
  const apps = installedApps(snapshot.setup)
  const pathname = usePathname()
  // Form screens pin a SaveBar to the same corner; keep the invite on entry screens only.
  const onEntryScreen = pathname === '/erp' || pathname === '/erp/dashboard'

  return (
    <>
      <AnimatePresence>
        {phase === 'prompt' && onEntryScreen && (
          <motion.aside
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            aria-labelledby="training-title"
            className="fixed inset-x-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 flex flex-col gap-3 rounded-2xl border-2 border-border-strong bg-popover p-5 text-popover-foreground shadow-hard-lg sm:left-auto sm:right-6 sm:w-96 md:bottom-6"
          >
            <div className="flex items-start justify-between gap-3">
              <h2 id="training-title" className="font-display text-xl font-bold tracking-tight">
                Tudo pronto. Quer conhecer seu sistema?
              </h2>
              <button type="button" onClick={() => finishTour('SKIPPED')} className="rounded-full p-1 hover:bg-accent" aria-label="Dispensar">
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {`${tourSteps.length} passos curtos sobre ${modules.length === 1 ? 'o módulo' : `os ${modules.length} módulos`}${apps.length > 1 ? ' e apps' : ''} que você montou. Dá para pular a qualquer momento.`}
            </p>
            <div className="flex items-center gap-3">
              <Button variant="primary" size="sm" onClick={startTour}>
                Fazer o tour
              </Button>
              <Button variant="link" size="sm" onClick={() => finishTour('SKIPPED')} className="text-muted-foreground">
                Agora não
              </Button>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {phase === 'touring' && <TourRunner steps={tourSteps} onFinish={() => finishTour('COMPLETED')} onSkip={() => finishTour('SKIPPED')} />}

      {phase === 'assembling' && <AssemblySequence snapshot={snapshot} onDone={markFirstEntry} />}

      <Dialog
        open={celebrate}
        onOpenChange={(o) => !o && dismissCelebration()}
        title={
          <span className="flex items-center gap-2">
            <PartyPopper className="size-5" aria-hidden="true" />
            Primeiros passos concluídos
          </span>
        }
        description="Você fez o tour e todas as tarefas. O Início cumpriu seu papel e se despede: daqui em diante, o Dashboard é a sua página principal."
        size="sm"
        footer={
          <Button
            variant="primary"
            iconRight={<ArrowRight aria-hidden="true" />}
            onClick={() => {
              dismissCelebration()
              router.push('/erp/dashboard')
            }}
          >
            Ir para o Dashboard
          </Button>
        }
      >
        <ul className="flex flex-col gap-2 text-sm">
          {home.tasks.map((t) => (
            <li key={t.id} className="flex items-center gap-2">
              <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
              {t.title}
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-muted-foreground">Mudou de ideia? Reative o Início em Configurações a qualquer momento.</p>
      </Dialog>
    </>
  )
}
