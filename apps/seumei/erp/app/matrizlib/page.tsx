import type { Metadata } from 'next'
import { MatrizLibHost } from './host'

export const metadata: Metadata = {
  title: 'MatrizLib',
  description: 'Ambiente visual da MatrizLib: Design Systems, componentes, telas, templates e prévia do Studio do ecossistema Matriz.',
}

export default function MatrizLibPage() {
  return <MatrizLibHost />
}
