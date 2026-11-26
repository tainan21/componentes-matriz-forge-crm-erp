import { BarChart3, BookOpen, CheckSquare, Handshake, LayoutDashboard, LifeBuoy, ListTodo, Megaphone, MessageCircle, Plug, Settings, Sparkles, Target, Users, UsersRound, Workflow } from 'lucide-react'
import type { ReactNode } from 'react'
import type { CrmNavIcon } from '@/domain/crm/experience'

export const CRM_NAV_ICON: Record<CrmNavIcon, ReactNode> = {
  home: <LayoutDashboard aria-hidden="true" />,
  today: <ListTodo aria-hidden="true" />,
  inbox: <MessageCircle aria-hidden="true" />,
  leads: <Target aria-hidden="true" />,
  customers: <Users aria-hidden="true" />,
  pipeline: <Handshake aria-hidden="true" />,
  tasks: <CheckSquare aria-hidden="true" />,
  support: <LifeBuoy aria-hidden="true" />,
  knowledge: <BookOpen aria-hidden="true" />,
  ai: <Sparkles aria-hidden="true" />,
  automations: <Workflow aria-hidden="true" />,
  analytics: <BarChart3 aria-hidden="true" />,
  campaigns: <Megaphone aria-hidden="true" />,
  segments: <UsersRound aria-hidden="true" />,
  templates: <Megaphone aria-hidden="true" />,
  channels: <Plug aria-hidden="true" />,
  settings: <Settings aria-hidden="true" />,
}
