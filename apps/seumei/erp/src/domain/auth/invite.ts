import type { RoleId } from '@/mocks/types'

export interface InvitePayload {
  company: string
  inviter: string
  name: string
  email: string
  role: RoleId
}

const ROLES: RoleId[] = ['owner', 'manager', 'cashier', 'kitchen', 'stock', 'attendant']

const toB64 = (s: string) =>
  typeof window === 'undefined' ? Buffer.from(s).toString('base64url') : btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const fromB64 = (s: string) =>
  typeof window === 'undefined' ? Buffer.from(s, 'base64url').toString() : decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))))

export function encodeInvite(p: InvitePayload): string {
  return toB64(JSON.stringify(p))
}

/** The token only carries display data; acceptance always requires proving the e-mail with a one-time code. */
export function decodeInvite(token: string): InvitePayload | null {
  try {
    const p = JSON.parse(fromB64(token)) as Partial<InvitePayload>
    if (!p.company || !p.email || !p.role || !ROLES.includes(p.role)) return null
    return { company: String(p.company).slice(0, 80), inviter: String(p.inviter ?? 'A equipe').slice(0, 80), name: String(p.name ?? '').slice(0, 80), email: String(p.email).slice(0, 254), role: p.role }
  } catch {
    return null
  }
}

export const ROLE_PITCH: Record<RoleId, { title: string; can: string[] }> = {
  owner: { title: 'Dona do negócio', can: ['Acesso total', 'Financeiro e relatórios', 'Equipe e cobrança'] },
  manager: { title: 'Gerência', can: ['Vendas e estoque', 'Relatórios do dia', 'Escalas da equipe'] },
  cashier: { title: 'Caixa', can: ['Abrir e fechar caixa', 'Registrar vendas', 'Emitir comprovantes'] },
  kitchen: { title: 'Cozinha', can: ['Fila de pedidos', 'Fichas técnicas', 'Avisar falta de insumo'] },
  stock: { title: 'Estoque', can: ['Entradas e saídas', 'Contagens', 'Pedidos de compra'] },
  attendant: { title: 'Atendimento', can: ['Chat com clientes', 'Pedidos e reservas', 'Cadastro de clientes'] },
}
