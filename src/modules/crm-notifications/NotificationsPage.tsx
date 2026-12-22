import { useCallback, useEffect, useMemo, useState } from 'react'
import { ApiError, isAbortError } from '../../shared/api/client'
import {
  listDepartments,
  listPositions,
  listRoles,
  listUsers,
  type DepartmentOption,
  type DirectoryUser,
  type PositionOption,
  type RoleOption,
} from '../../shared/api/users'
import { userDisplayName } from '../../shared/auth/types'
import { addRecipient, createTelegramLink, disableRecipient, listMessagingAccounts, listRecipients } from './api'
import {
  BOT_OPTIONS,
  CRM_BOT_CODE,
  botLabel,
  connectionLabel,
  type MessagingAccount,
  type NotificationRecipient,
  type TelegramLink,
} from './types'

const POLL_MS = 3000
const POLL_LIMIT_MS = 120_000

function formatDate(value: string): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString('ru-RU')
}

function lookupName<T extends { id: number; name: string }>(items: T[], id: number): string {
  return items.find((item) => item.id === id)?.name ?? ''
}

export function NotificationsPage() {
  const [recipients, setRecipients] = useState<NotificationRecipient[]>([])
  const [accounts, setAccounts] = useState<MessagingAccount[]>([])
  const [users, setUsers] = useState<DirectoryUser[]>([])
  const [roles, setRoles] = useState<RoleOption[]>([])
  const [positions, setPositions] = useState<PositionOption[]>([])
  const [departments, setDepartments] = useState<DepartmentOption[]>([])
  const [query, setQuery] = useState('')
  const [departmentId, setDepartmentId] = useState('')
  const [selectedUserId, setSelectedUserId] = useState('')
  const [botCode, setBotCode] = useState(CRM_BOT_CODE)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [link, setLink] = useState<TelegramLink | null>(null)
  const [linkUserId, setLinkUserId] = useState('')

  const accountsByUser = useMemo(() => {
    const map = new Map<string, MessagingAccount>()
    for (const account of accounts) {
      if (account.user_id) map.set(account.user_id, account)
    }
    return map
  }, [accounts])

  const visibleRecipients = useMemo(
    () => recipients.filter((row) => row.bot_code === botCode),
    [recipients, botCode],
  )

  const recipientIds = useMemo(
    () => new Set(visibleRecipients.filter((row) => row.is_active).map((row) => row.user_id)),
    [visibleRecipients],
  )

  const usersById = useMemo(() => {
    const map = new Map<string, DirectoryUser>()
    for (const user of users) map.set(user.user_id, user)
    return map
  }, [users])

  const visibleUsers = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return users
      .filter((user) => user.is_active)
      .filter((user) => (departmentId ? String(user.department_id) === departmentId : true))
      .filter((user) => {
        if (!needle) return true
        const haystack = `${userDisplayName(user)} ${user.email} ${user.role_type}`.toLowerCase()
        return haystack.includes(needle)
      })
      .sort((a, b) => userDisplayName(a).localeCompare(userDisplayName(b), 'ru'))
  }, [users, query, departmentId])

  const refresh = useCallback(async (signal?: AbortSignal) => {
    const [nextRecipients, nextAccounts] = await Promise.all([
      listRecipients(signal),
      listMessagingAccounts(botCode, signal).catch(() => [] as MessagingAccount[]),
    ])
    setRecipients(nextRecipients)
    setAccounts(nextAccounts)
    return { recipients: nextRecipients, accounts: nextAccounts }
  }, [botCode])

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')
    void Promise.all([
      refresh(controller.signal).catch((err: unknown) => {
        if (controller.signal.aborted || isAbortError(err)) return
        const message = err instanceof Error ? err.message : 'Не удалось загрузить получателей'
        setError(
          err instanceof ApiError && err.status === 404
            ? `${message} Проверьте, что в локальном ConstrTodo уже есть маршруты уведомлений.`
            : message,
        )
      }),
      listUsers(controller.signal),
      listRoles(controller.signal).catch(() => [] as RoleOption[]),
      listPositions(controller.signal).catch(() => [] as PositionOption[]),
      listDepartments(controller.signal).catch(() => [] as DepartmentOption[]),
    ])
      .then(([, nextUsers, nextRoles, nextPositions, nextDepartments]) => {
        setUsers(nextUsers)
        setRoles(nextRoles)
        setPositions(nextPositions)
        setDepartments(nextDepartments)
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted || isAbortError(err)) return
        setError(err instanceof Error ? err.message : 'Не удалось загрузить данные')
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [refresh])

  useEffect(() => {
    if (!linkUserId) return
    const controller = new AbortController()
    const started = Date.now()
    const timer = window.setInterval(() => {
      if (Date.now() - started > POLL_LIMIT_MS) {
        window.clearInterval(timer)
        return
      }
      void refresh(controller.signal)
        .then((next) => {
          if (controller.signal.aborted) return
          const account = next.accounts.find((row) => row.user_id === linkUserId && row.bot_code === botCode)
          const recipient = next.recipients.find((row) => row.user_id === linkUserId && row.bot_code === botCode)
          const status = account?.connection_status ?? recipient?.connection_status
          if (status === 'connected') {
            setNotice('Telegram подключён.')
            setLinkUserId('')
          }
        })
        .catch(() => undefined)
    }, POLL_MS)
    return () => {
      controller.abort()
      window.clearInterval(timer)
    }
  }, [linkUserId, refresh, botCode])

  async function run(action: () => Promise<void>, success: string) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await action()
      setNotice(success)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Не удалось выполнить действие'
      if (err instanceof ApiError && err.status === 404) {
        setError(`${message} Проверьте, что в локальном ConstrTodo уже есть маршруты уведомлений.`)
      } else {
        setError(message)
      }
    } finally {
      setBusy(false)
    }
  }

  async function handleAdd() {
    if (!selectedUserId) return
    await run(async () => {
      const created = await addRecipient(selectedUserId, botCode)
      const next = await refresh()
      const account = next.accounts.find((row) => row.user_id === selectedUserId && row.bot_code === botCode)
      const status = account?.connection_status ?? created.connection_status
      if (status !== 'connected') {
        const nextLink = await createTelegramLink(selectedUserId, botCode)
        setLink(nextLink)
        setLinkUserId(selectedUserId)
      } else {
        setLink(null)
        setLinkUserId('')
      }
    }, 'Получатель сохранён.')
  }

  async function handleConnect(userId: string) {
    await run(async () => {
      const nextLink = await createTelegramLink(userId, botCode)
      setLink(nextLink)
      setLinkUserId(userId)
    }, 'Ссылка для подключения Telegram создана.')
  }

  async function handleDisable(recipient: NotificationRecipient) {
    const confirmed = window.confirm(`Отключить уведомления для ${recipient.name || recipient.email}?`)
    if (!confirmed) return
    await run(async () => {
      await disableRecipient(recipient.id)
      if (linkUserId === recipient.user_id) {
        setLink(null)
        setLinkUserId('')
      }
      await refresh()
    }, 'Получатель отключён.')
  }

  return (
    <section className="page">
      <header className="page-header">
        <p className="eyebrow">CRM</p>
        <h1>Telegram-уведомления</h1>
        <p className="muted">Получатели события «создан бланк проекта». Бот задаётся кодом `bot_code`.</p>
      </header>

      {error ? <p className="banner error">{error}</p> : null}
      {notice ? <p className="banner ok">{notice}</p> : null}

      <div className="grid-2">
        <section className="card">
          <h2>Добавить получателя</h2>
          <div className="filters">
            <label>
              Поиск
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Имя или email" />
            </label>
            <label>
              Отдел
              <select value={departmentId} onChange={(event) => setDepartmentId(event.target.value)}>
                <option value="">Все отделы</option>
                {departments.map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Бот
              <select
                value={botCode}
                onChange={(event) => {
                  setBotCode(event.target.value)
                  setLink(null)
                  setLinkUserId('')
                }}
              >
                {BOT_OPTIONS.map((bot) => (
                  <option key={bot.code} value={bot.code}>
                    {bot.name} ({bot.code})
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label>
            Сотрудник
            <select value={selectedUserId} onChange={(event) => setSelectedUserId(event.target.value)}>
              <option value="">Выберите сотрудника</option>
              {visibleUsers.map((user) => (
                <option key={user.user_id} value={user.user_id}>
                  {userDisplayName(user)} · {user.email}
                  {recipientIds.has(user.user_id) ? ' · уже в списке' : ''}
                </option>
              ))}
            </select>
          </label>
          {selectedUserId ? (
            <SelectedUserMeta
              user={usersById.get(selectedUserId) ?? null}
              roles={roles}
              positions={positions}
              departments={departments}
            />
          ) : null}
          <button type="button" className="primary" disabled={busy || !selectedUserId || !botCode} onClick={() => void handleAdd()}>
            Добавить и подключить Telegram
          </button>
        </section>

        <section className="card">
          <h2>Подключение бота</h2>
          {link ? (
            <div className="link-box">
              <p>Откройте ссылку и нажмите `/start` в боте {botLabel(link.bot_code || botCode)}.</p>
              <a className="primary link-button" href={link.deep_link} target="_blank" rel="noreferrer">
                Открыть Telegram
              </a>
              <p className="muted">Ссылка действует до {formatDate(link.expires_at)}</p>
              {linkUserId ? <p className="muted">Статус обновляется автоматически, пока идёт подключение.</p> : null}
            </div>
          ) : (
            <p className="muted">После добавления сотрудника здесь появится ссылка, если Telegram ещё не подключён.</p>
          )}
        </section>
      </div>

      <section className="card">
        <div className="table-head">
          <h2>Получатели</h2>
          <button type="button" className="ghost" disabled={busy || loading} onClick={() => void refresh().catch((err: unknown) => setError(err instanceof Error ? err.message : 'Не удалось обновить список'))}>
            Обновить
          </button>
        </div>
        {loading ? <p className="muted">Загружаем список…</p> : null}
        {!loading && visibleRecipients.length === 0 ? <p className="muted">Получателей пока нет.</p> : null}
        {visibleRecipients.length > 0 ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Сотрудник</th>
                  <th>Бот</th>
                  <th>Канал</th>
                  <th>Статус Telegram</th>
                  <th>Активен</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {visibleRecipients.map((recipient) => {
                  const account = accountsByUser.get(recipient.user_id)
                  const status = account?.connection_status ?? recipient.connection_status
                  return (
                    <tr key={recipient.id}>
                      <td>
                        <strong>{recipient.name || recipient.email}</strong>
                        <div className="muted">{recipient.email}</div>
                      </td>
                      <td>{botLabel(recipient.bot_code)}</td>
                      <td>{recipient.channel}</td>
                      <td>
                        <span className={`status status-${status}`}>{connectionLabel(status)}</span>
                      </td>
                      <td>{recipient.is_active ? 'Да' : 'Нет'}</td>
                      <td className="row-actions">
                        {recipient.is_active && status !== 'connected' ? (
                          <button type="button" className="ghost" disabled={busy} onClick={() => void handleConnect(recipient.user_id)}>
                            Ссылка
                          </button>
                        ) : null}
                        {recipient.is_active ? (
                          <button type="button" className="ghost danger" disabled={busy} onClick={() => void handleDisable(recipient)}>
                            Отключить
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="ghost"
                            disabled={busy}
                            onClick={() => {
                              setSelectedUserId(recipient.user_id)
                              void run(async () => {
                                await addRecipient(recipient.user_id, recipient.bot_code || botCode)
                                await refresh()
                              }, 'Получатель снова включён.')
                            }}
                          >
                            Включить
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>
    </section>
  )
}

function SelectedUserMeta({
  user,
  roles,
  positions,
  departments,
}: {
  user: DirectoryUser | null
  roles: RoleOption[]
  positions: PositionOption[]
  departments: DepartmentOption[]
}) {
  if (!user) return null
  const role = roles.find((item) => item.type === user.role_type)?.name || user.role_type
  const position = lookupName(positions, user.position_id) || user.position_type || '—'
  const department = lookupName(departments, user.department_id) || '—'
  return (
    <p className="muted">
      {role} · {position} · {department}
    </p>
  )
}
