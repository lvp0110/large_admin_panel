export type NavItem = {
  to: string
  label: string
}

export type NavGroup = {
  id: string
  title: string
  items: NavItem[]
}

export const NAV_GROUPS: NavGroup[] = [
  {
    id: 'crm',
    title: 'CRM',
    items: [{ to: '/notifications', label: 'Уведомления' }],
  },
  {
    id: 'coworker',
    title: 'Калькулятор АГ',
    items: [
      { to: '/coworker/constructions', label: 'Конструкции' },
      { to: '/coworker/materials', label: 'Материалы' },
      { to: '/coworker/regions', label: 'Регионы' },
    ],
  },
]
