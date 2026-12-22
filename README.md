# Единая админка

Локальная панель для поэтапного объединения админок CRM и `ag_co_worker`. Своего backend нет: auth и API живут в ConstrTodo.

## Запуск

Нужны Node.js 20+, npm и ConstrTodo на `http://localhost:3005`.

```bash
npm install
npm run dev
```

Приложение откроется на [http://localhost:5176](http://localhost:5176).

Если ConstrTodo слушает другой адрес, создайте `.env.development.local`:

```bash
UPSTREAM_TARGET=http://localhost:3005
```

Войти можно учёткой с `role_type: "admin"`.

UI-маршруты не пересекаются с API ConstrTodo: уведомления открываются на `/notifications`, API остаётся на `/crm/*`.
