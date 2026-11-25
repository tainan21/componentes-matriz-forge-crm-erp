'use client'

import { Boxes, Building2, Component, Handshake } from 'lucide-react'
import { MatrizLibApp } from '@matriz/lib-app'

/** The host only tells MatrizLib which apps exist and where they live. */
export function MatrizLibHost() {
  return (
    <MatrizLibApp
      apps={[
        { appId: 'erp', label: 'SeuMei ERP', shortLabel: 'ERP', description: 'Operação, estoque e financeiro', icon: <Boxes aria-hidden="true" />, status: 'available', destination: '/erp/dashboard' },
        { appId: 'crm', label: 'SeuMei CRM', shortLabel: 'CRM', description: 'Relacionamento e vendas consultivas', icon: <Handshake aria-hidden="true" />, status: 'not_enabled', statusHint: 'Em breve.' },
        { appId: 'hub', label: 'Hub SeuMei', shortLabel: 'Hub', description: 'Conta, plano e cobrança', icon: <Building2 aria-hidden="true" />, status: 'not_enabled', statusHint: 'Em breve.' },
        { appId: 'matrizlib', label: 'MatrizLib', shortLabel: 'Lib', description: 'Componentes, temas e blocos', icon: <Component aria-hidden="true" />, status: 'current' },
      ]}
    />
  )
}
