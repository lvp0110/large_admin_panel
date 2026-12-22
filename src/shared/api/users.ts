import { apiRequest, asList } from './client'

export type DirectoryUser = {
  user_id: string
  first_name: string
  middle_name: string
  last_name: string
  email: string
  role_type: string
  position_id: number
  position_type?: string
  department_id: number
  is_active: boolean
}

export type RoleOption = {
  id: number
  type: string
  name: string
}

export type PositionOption = {
  id: number
  type: string
  name: string
  department_id: number
}

export type DepartmentOption = {
  id: number
  name: string
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : null
}

export async function listUsers(signal?: AbortSignal): Promise<DirectoryUser[]> {
  const data = await apiRequest<unknown>('/content/users/all', { signal })
  return asList(data)
    .map((row) => asRecord(row))
    .filter((row): row is Record<string, unknown> => Boolean(row?.user_id))
    .map((row) => ({
      user_id: String(row.user_id),
      first_name: String(row.first_name ?? ''),
      middle_name: String(row.middle_name ?? ''),
      last_name: String(row.last_name ?? ''),
      email: String(row.email ?? ''),
      role_type: String(row.role_type ?? ''),
      position_id: Number(row.position_id ?? 0),
      position_type: row.position_type ? String(row.position_type) : undefined,
      department_id: Number(row.department_id ?? 0),
      is_active: row.is_active !== false,
    }))
}

export async function listRoles(signal?: AbortSignal): Promise<RoleOption[]> {
  const data = await apiRequest<unknown>('/admin/users/roles', { signal })
  return asList(data)
    .map((row) => asRecord(row))
    .filter((row): row is Record<string, unknown> => Boolean(row))
    .map((row) => ({
      id: Number(row.id ?? 0),
      type: String(row.type ?? ''),
      name: String(row.name ?? row.type ?? ''),
    }))
}

export async function listPositions(signal?: AbortSignal): Promise<PositionOption[]> {
  const data = await apiRequest<unknown>('/admin/users/positions', { signal })
  return asList(data)
    .map((row) => asRecord(row))
    .filter((row): row is Record<string, unknown> => Boolean(row))
    .map((row) => ({
      id: Number(row.id ?? 0),
      type: String(row.type ?? ''),
      name: String(row.name ?? row.type ?? ''),
      department_id: Number(row.department_id ?? 0),
    }))
}

export async function listDepartments(signal?: AbortSignal): Promise<DepartmentOption[]> {
  const data = await apiRequest<unknown>('/content/users/departments', { signal })
  return asList(data)
    .map((row) => asRecord(row))
    .filter((row): row is Record<string, unknown> => Boolean(row))
    .map((row) => ({
      id: Number(row.id ?? 0),
      name: String(row.name ?? ''),
    }))
}
