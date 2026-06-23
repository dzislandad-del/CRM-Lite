# CRM-lite

Email рассылка лидов из Google Sheets. Монорепо: React + Node.js + PostgreSQL.

## Быстрый старт

### 1. Установка зависимостей

```bash
# Root
npm install

# Server
cd server && npm install

# Client
cd client && npm install
```

### 2. Переменные окружения

```bash
cp server/.env.example server/.env
# Заполни DATABASE_URL, REDIS_URL, JWT_SECRET
```

### 3. База данных

```bash
cd server
npx prisma migrate dev --name init
npx prisma generate
```

### 4. Запуск

```bash
# В корне — запускает и сервер и клиент
npm run dev
```

Клиент: http://localhost:5173  
API: http://localhost:3001

## Деплой на Railway

1. Создай новый проект в Railway
2. Добавь сервисы: Web (GitHub repo), PostgreSQL, Redis
3. Установи переменные окружения из `.env.example`
4. Railway автоматически запустит `npm start`

## Структура

```
/
├── client/          # React + Vite
│   └── src/
│       ├── pages/   # Leads, Campaigns, Templates, Dashboard, Settings
│       ├── components/ # Layout, общие компоненты
│       ├── api/     # fetch-обёртки
│       └── hooks/   # useAuth
├── server/
│   ├── prisma/      # schema.prisma
│   └── src/
│       ├── routes/  # Express роутеры
│       ├── services/ # sheets.js, smtp.js
│       ├── jobs/    # BullMQ emailQueue
│       └── middleware/ # auth, errorHandler
└── railway.toml
```

## Переменные переменные в шаблонах

`{firstName}` `{lastName}` `{company}` `{industry}` `{position}` `{email}` `{website}`

## Service Account для Google Sheets

1. Создай Service Account в Google Cloud Console
2. Скачай JSON ключ
3. Закодируй в base64: `base64 -w 0 service-account.json`
4. Вставь в Настройки → Google Sheets
5. Дай Service Account доступ к таблице (Viewer)
