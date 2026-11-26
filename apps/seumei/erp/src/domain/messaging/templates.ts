import type { BusinessType } from '@/domain/onboarding/contracts'

/**
 * WhatsApp message templates. Owner: ERP (approval, cost and one-to-many use live there).
 * The CRM composer only READS approved templates through the ERP port; it never creates or
 * edits one. Categories follow WhatsApp's rules: outside the 24 h window only an approved
 * template can open a conversation, and `marketing` also needs the customer's opt-in (LGPD).
 */

export type TemplateCategory = 'marketing' | 'utility' | 'authentication'
export type TemplateStatus = 'approved' | 'pending' | 'rejected'

export interface MessageTemplate {
  id: string
  name: string
  category: TemplateCategory
  status: TemplateStatus
  /** Variables in braces: {nome}, {empresa}, {pedido}… */
  body: string
  /** Up to 3 quick-reply buttons (WhatsApp limit). */
  buttons?: string[]
}

export const TEMPLATE_CATEGORY_META: Record<TemplateCategory, { label: string; hint: string }> = {
  marketing: { label: 'Marketing', hint: 'Ofertas e novidades. Só para quem aceitou receber.' },
  utility: { label: 'Utilidade', hint: 'Pedido, entrega, agendamento e pagamento.' },
  authentication: { label: 'Autenticação', hint: 'Códigos de acesso.' },
}

export const TEMPLATE_STATUS_META: Record<TemplateStatus, { label: string }> = {
  approved: { label: 'Aprovado' },
  pending: { label: 'Em análise' },
  rejected: { label: 'Recusado' },
}

/** WhatsApp limits used by the composer and, later, by the campaign rehearsal. */
export const WHATSAPP_LIMITS = { bodyChars: 1024, buttons: 3, buttonChars: 20 } as const

export function templateVariables(body: string): string[] {
  return [...new Set([...body.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))]
}

/** Fills `{var}`; the first name only for `{nome}`. Missing variables stay visible as `{var}`. */
export function renderTemplate(body: string, vars: Record<string, string | undefined>): string {
  return body.replace(/\{(\w+)\}/g, (raw, key: string) => {
    const v = vars[key]
    if (!v) return raw
    return key === 'nome' ? v.trim().split(/\s+/)[0] : v
  })
}

const COMMON: MessageTemplate[] = [
  { id: 'tpl_retomar', name: 'Retomar conversa', category: 'utility', status: 'approved', body: 'Oi, {nome}! Aqui é da {empresa}. Vi sua mensagem e quero te ajudar. Podemos continuar por aqui?', buttons: ['Sim, vamos', 'Agora não'] },
  { id: 'tpl_pedido_pronto', name: 'Pedido pronto', category: 'utility', status: 'approved', body: 'Oi, {nome}! Seu pedido na {empresa} está pronto. Quer que a gente combine a retirada ou a entrega?' },
  { id: 'tpl_pagamento', name: 'Lembrete de pagamento', category: 'utility', status: 'approved', body: 'Oi, {nome}. Passando para lembrar do pagamento combinado com a {empresa}. Se já pagou, pode ignorar esta mensagem.' },
  { id: 'tpl_saudade', name: 'Sentimos sua falta', category: 'marketing', status: 'approved', body: 'Oi, {nome}! Faz tempo que você não aparece na {empresa}. Separamos um mimo para a sua próxima visita.', buttons: ['Quero ver'] },
  { id: 'tpl_novidade', name: 'Novidade da semana', category: 'marketing', status: 'pending', body: 'Oi, {nome}! Chegou novidade na {empresa} e lembramos de você.' },
]

const BY_TYPE: Partial<Record<BusinessType, MessageTemplate[]>> = {
  FOOD: [{ id: 'tpl_cardapio', name: 'Cardápio do dia', category: 'marketing', status: 'approved', body: 'Oi, {nome}! O cardápio de hoje na {empresa} já saiu. Quer que eu mande?', buttons: ['Quero', 'Hoje não'] }],
  SERVICES: [{ id: 'tpl_agenda', name: 'Confirmar horário', category: 'utility', status: 'approved', body: 'Oi, {nome}! Confirmando seu horário na {empresa}. Podemos manter?', buttons: ['Confirmar', 'Remarcar'] }],
  RETAIL: [{ id: 'tpl_reposicao', name: 'Produto de volta', category: 'marketing', status: 'approved', body: 'Oi, {nome}! O produto que você procurava voltou ao estoque da {empresa}.' }],
}

/** Demo catalog until the ERP template editor (Etapa 5) persists its own list. */
export function defaultTemplates(businessType: BusinessType | null): MessageTemplate[] {
  return [...COMMON, ...((businessType && BY_TYPE[businessType]) || [])]
}

export function approvedTemplates(list: readonly MessageTemplate[]): MessageTemplate[] {
  return list.filter((t) => t.status === 'approved')
}
