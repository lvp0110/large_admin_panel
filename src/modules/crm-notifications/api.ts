import { apiRequest, asList } from '../../shared/api/client'
import {
  CRM_BOT_CODE,
  PROJECT_FORM_CREATED,
  TELEGRAM_CHANNEL,
  type MessagingAccount,
  type NotificationRecipient,
  type TelegramLink,
} from './types'

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : null
}

function asRecipient(row: Record<string, unknown>): NotificationRecipient {
  return {
    id: Number(row.id ?? 0),
    event_type: String(row.event_type ?? ''),
    user_id: String(row.user_id ?? ''),
    name: String(row.name ?? ''),
    email: String(row.email ?? ''),
    channel: String(row.channel ?? TELEGRAM_CHANNEL),
    bot_code: String(row.bot_code ?? CRM_BOT_CODE),
    is_active: row.is_active !== false,
    connection_status: String(row.connection_status ?? 'unknown'),
    created_at: String(row.created_at ?? ''),
    updated_at: String(row.updated_at ?? ''),
  }
}

export async function listRecipients(signal?: AbortSignal): Promise<NotificationRecipient[]> {
  const data = await apiRequest<unknown>(
    `/crm/notification-recipients?event_type=${encodeURIComponent(PROJECT_FORM_CREATED)}`,
    { signal },
  )
  return asList(data)
    .map((row) => asRecord(row))
    .filter((row): row is Record<string, unknown> => Boolean(row))
    .map(asRecipient)
}

export async function addRecipient(userId: string, botCode: string): Promise<NotificationRecipient> {
  const data = await apiRequest<unknown>('/crm/notification-recipients', {
    method: 'POST',
    body: JSON.stringify({
      event_type: PROJECT_FORM_CREATED,
      user_id: userId,
      channel: TELEGRAM_CHANNEL,
      bot_code: botCode,
    }),
  })
  const row = asRecord(data)
  if (!row) throw new Error('Сервер не вернул настройку получателя')
  return asRecipient(row)
}

export async function disableRecipient(id: number): Promise<void> {
  await apiRequest(`/crm/notification-recipients/${id}`, { method: 'DELETE' })
}

export async function createTelegramLink(userId: string, botCode: string): Promise<TelegramLink> {
  const data = await apiRequest<unknown>(
    `/crm/messaging/bots/${encodeURIComponent(botCode)}/users/${encodeURIComponent(userId)}/telegram-link`,
    { method: 'POST' },
  )
  const row = asRecord(data)
  if (!row?.deep_link) throw new Error('Сервер не вернул ссылку Telegram')
  return {
    recipient_id: String(row.recipient_id ?? ''),
    bot_code: String(row.bot_code ?? botCode),
    deep_link: String(row.deep_link),
    expires_at: String(row.expires_at ?? ''),
  }
}

export async function listMessagingAccounts(botCode: string, signal?: AbortSignal): Promise<MessagingAccount[]> {
  const data = await apiRequest<unknown>(
    `/crm/messaging/accounts?bot_code=${encodeURIComponent(botCode)}`,
    { signal },
  )
  return asList(data)
    .map((row) => asRecord(row))
    .filter((row): row is Record<string, unknown> => Boolean(row))
    .map((row) => ({
      id: Number(row.id ?? 0),
      user_id: String(row.user_id ?? ''),
      name: String(row.name ?? ''),
      email: String(row.email ?? ''),
      provider: String(row.provider ?? ''),
      source_system: String(row.source_system ?? ''),
      bot_code: String(row.bot_code ?? botCode),
      external_recipient_id: String(row.external_recipient_id ?? ''),
      connection_status: String(row.connection_status ?? 'unknown'),
      is_active: row.is_active !== false,
      last_synced_at: String(row.last_synced_at ?? ''),
      created_at: String(row.created_at ?? ''),
      updated_at: String(row.updated_at ?? ''),
    }))
}
