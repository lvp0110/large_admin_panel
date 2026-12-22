import type { ReactElement } from 'react'

export function AdminMaterialPage(): ReactElement
export default function AdminPage(props: {
  listKey: 'constructions' | 'materials' | 'regions'
}): ReactElement
