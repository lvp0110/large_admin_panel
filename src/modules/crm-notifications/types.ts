export const PROJECT_FORM_CREATED = 'project_form_created'
export const TELEGRAM_CHANNEL = 'telegram'

export type ConnectionStatus =
  | 'unknown'
  | 'pending'
  | 'connected'
  | 'blocked'
  | 'disconnected'
  | 'failed'
  | string

export type NotificationRecipient = {
  id: number
  event_type: string
  user_id: string
  name: string
  email: string
  channel: string
  is_active: boolean
  connection_status: ConnectionStatus
  created_at: string
  updated_at: string
}

export type TelegramLink = {
  recipient_id: string
  deep_link: string
  expires_at: string
}

export type MessagingAccount = {
  id: number
  user_id: string
  name: string
  email: string
  provider: string
  source_system: string
  external_recipient_id: string
  connection_status: ConnectionStatus
  is_active: boolean
  last_synced_at: string
  created_at: string
  updated_at: string
}

export const CONNECTION_LABELS: Record<string, string> = {
  unknown: 'Нет привязки',
  pending: 'Ожидает подключения',
  connected: 'Подключён',
  blocked: 'Заблокирован',
  disconnected: 'Отключён',
  failed: 'Ошибка доставки',
}

export function connectionLabel(status: ConnectionStatus | undefined): string {
  if (!status) return CONNECTION_LABELS.unknown
  return CONNECTION_LABELS[status] ?? status
}
