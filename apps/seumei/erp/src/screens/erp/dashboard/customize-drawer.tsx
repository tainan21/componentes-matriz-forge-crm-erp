'use client'

import { RotateCcw, Wand2 } from 'lucide-react'
import { useState } from 'react'
import { metricAvailable, recommendedKpis, sectionAvailable } from '@/domain/erp/dashboard'
import { useErp, useErpActions } from '@/mocks/store'
import type { ChartMetric, DashboardPrefs, DashboardSection, MetricId } from '@/mocks/types'
import { Callout, Drawer, useToast } from '@matriz/blocks'
import { Button, Field, Fieldset, Select, Switch } from '@matriz/primitives'
import { useExperience } from '@/screens/erp/shell/experience'
import { CHART_OPTIONS, DEFAULT_DASHBOARD, METRICS, SECTION_LABELS } from './metrics'

type Draft = Omit<DashboardPrefs, 'customizedAt'>

/**
 * The dashboard is the only configurable screen. Configuration is deliberately simple:
 * four selects for the headline metrics, one for the chart, switches for sections.
 * Changes preview live behind the drawer; "Salvar" persists, "Cancelar" restores.
 */
export function CustomizeDrawer({ open, onOpenChange, onPreview }: { open: boolean; onOpenChange: (o: boolean) => void; onPreview: (d: Draft | null) => void }) {
  const state = useErp()
  const actions = useErpActions()
  const { toast } = useToast()
  const { experience } = useExperience()
  const saved = state.dashboard
  const [draft, setDraft] = useState<Draft>(saved)
  const metricOptions = (id: MetricId) =>
    Object.values(METRICS)
      .filter((m) => m.id === id || metricAvailable(m.id, experience))
      .map((m) => ({ value: m.id, label: metricAvailable(m.id, experience) ? m.label : `${m.label} (indisponível)` }))
  const unavailableKpis = draft.kpis.filter((id) => !metricAvailable(id, experience)).length

  const update = (patch: Partial<Draft>) => {
    const next = { ...draft, ...patch }
    setDraft(next)
    onPreview(next)
  }
  const setKpi = (idx: number, id: MetricId) => {
    const kpis = [...draft.kpis] as Draft['kpis']
    const dupe = kpis.indexOf(id)
    if (dupe !== -1 && dupe !== idx) kpis[dupe] = kpis[idx]
    kpis[idx] = id
    update({ kpis })
  }
  const close = (persist: boolean) => {
    if (persist) {
      actions.updateDashboard(draft)
      toast({ title: 'Dashboard salvo', description: 'Suas métricas ficam assim até você mudar de novo.', tone: 'success' })
    } else setDraft(saved)
    onPreview(null)
    onOpenChange(false)
  }

  return (
    <Drawer
      open={open}
      onOpenChange={(o) => !o && close(false)}
      eyebrow="Só o dashboard é personalizável"
      title="Personalizar dashboard"
      description="Escolha o que você quer ver primeiro. A prévia aparece atrás deste painel."
      footer={
        <>
          <Button variant="ghost" icon={<RotateCcw aria-hidden="true" />} onClick={() => update(DEFAULT_DASHBOARD)} className="mr-auto">
            Padrão SeuMei
          </Button>
          <Button variant="ghost" onClick={() => close(false)}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={() => close(true)}>
            Salvar
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-8">
        <Fieldset legend="Métricas principais" description="Quatro números no topo. Só aparecem métricas dos módulos ativos. Se escolher uma repetida, as duas trocam de lugar.">
          {unavailableKpis > 0 && (
            <Callout tone="warning" title={`${unavailableKpis} métrica(s) sem módulo ativo`}>
              Sua escolha foi guardada, mas o módulo correspondente está desligado. Troque a métrica ou reative o módulo em Configurações.
            </Callout>
          )}
          <Button variant="secondary" size="sm" icon={<Wand2 aria-hidden="true" />} onClick={() => {
              const rec = recommendedKpis(experience)
              update({ kpis: [...rec, ...draft.kpis.filter((k) => !rec.includes(k))].slice(0, 4) as Draft['kpis'] })
            }} className="self-start">
            Usar sugestão para o meu negócio
          </Button>
          {draft.kpis.map((id, idx) => (
            <Field key={idx} label={`Posição ${idx + 1}`} hint={METRICS[id].description}>
              <Select value={id} onChange={(e) => setKpi(idx, e.target.value as MetricId)} options={metricOptions(id)} />
            </Field>
          ))}
        </Fieldset>

        <Fieldset legend="Gráfico principal">
          <Field label="Mostrar no gráfico">
            <Select value={draft.chart} onChange={(e) => update({ chart: e.target.value as ChartMetric })} options={CHART_OPTIONS} />
          </Field>
          <Field label="Período padrão">
            <Select
              value={draft.period}
              onChange={(e) => update({ period: e.target.value as Draft['period'] })}
              options={[
                { value: 'today', label: 'Hoje' },
                { value: '7d', label: 'Últimos 7 dias' },
                { value: '30d', label: 'Últimos 30 dias' },
              ]}
            />
          </Field>
          <Switch checked={draft.compare} onCheckedChange={(compare) => update({ compare })} label="Comparar com o período anterior" description="Linha tracejada e variação nos cartões." />
          <Switch
            checked={draft.includeSimulations}
            onCheckedChange={(includeSimulations) => update({ includeSimulations })}
            label="Incluir vendas de simulação"
            description="Quando ligado, os números passam a misturar demonstração. Fica sinalizado no topo."
          />
          {draft.includeSimulations && <Callout tone="simulation">Os totais vão incluir pedidos de simulação. Eles nunca contam como receita confirmada no financeiro.</Callout>}
        </Fieldset>

        <Fieldset legend="Seções" description="Desligue o que não usa. A ordem é fixa para todo mundo achar tudo no mesmo lugar.">
          {(Object.keys(SECTION_LABELS) as DashboardSection[]).filter((s) => sectionAvailable(s, experience)).map((s) => (
            <Switch key={s} checked={draft.sections[s]} onCheckedChange={(on) => update({ sections: { ...draft.sections, [s]: on } })} label={SECTION_LABELS[s].label} description={SECTION_LABELS[s].description} />
          ))}
        </Fieldset>
      </div>
    </Drawer>
  )
}
