export type AuthUser = {
  user_id: string
  first_name: string
  middle_name: string
  last_name: string
  email: string
  role_type: string
  position_type?: string
  position_id?: number
  department_id?: number
  is_active?: boolean
}

export function userDisplayName(user: Pick<AuthUser, 'first_name' | 'middle_name' | 'last_name' | 'email'>): string {
  const name = [user.last_name, user.first_name, user.middle_name].filter(Boolean).join(' ').trim()
  return name || user.email
}

export function isAdmin(user: AuthUser | null | undefined): boolean {
  return String(user?.role_type ?? '')
    .trim()
    .toLowerCase() === 'admin'
}
