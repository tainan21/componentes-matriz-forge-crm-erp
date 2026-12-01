import type { Metadata } from 'next'
import { LoginScreen } from '@/screens/auth/login-screen'

export const metadata: Metadata = { title: 'Entrar · SeuMei', description: 'Entre no SeuMei com um código enviado para o seu e-mail.' }

export default function Page() {
  return <LoginScreen />
}
