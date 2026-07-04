# Booking Service — фронтенд

Веб-приложение (Next.js App Router + TypeScript + shadcn/ui) поверх Booking
Service API. Типы и клиент генерируются из OpenAPI-спеки TypeSpec.

## Требования

- **Node.js ≥ 20.9** (Next.js 16). В этом окружении используется Node 24 через nvm:
  ```bash
  nvm use 24
  ```

## Запуск

```bash
npm install
npm run dev        # http://localhost:3000
```

## Подключение к API

Браузер обращается к тому же origin по пути `/backend/*`, а Next.js проксирует
запросы на реальный бэкенд (см. `next.config.ts`) — так нет проблем с CORS.

Укажите адрес бэкенда в `.env.local`:

```
API_BASE_URL=http://localhost:8080   # поменяйте порт под свой API
```

## Генерация типов из OpenAPI

Клиент строго типизирован по спеке. После изменения TypeSpec-спеки
(`../main.tsp`) перегенерируйте её (`tsp compile` в корне) и обновите типы:

```bash
npm run gen:api    # ../tsp-output/schema/openapi.yaml -> src/lib/api/schema.ts
```

## Структура

```
src/
  app/
    book/              # выбор типа встречи → дата → слот → форма → создание брони
    bookings/          # список броней (предстоящие/прошедшие), отмена, перенос
    event-types/       # CRUD типов встреч (админ)
    layout.tsx         # оболочка + провайдеры (React Query, Toaster)
  components/
    ui/                # компоненты shadcn/ui
    site-nav.tsx       # верхняя навигация
    booking-actions.tsx# диалоги отмены и переноса
  lib/
    api/
      schema.ts        # СГЕНЕРИРОВАНО openapi-typescript (не редактировать)
      client.ts        # openapi-fetch + openapi-react-query ($api)
      error.ts         # извлечение сообщения об ошибке
    format.ts          # форматирование дат, статусы
```

## Скрипты

| Скрипт            | Действие                     |
| ----------------- | ---------------------------- |
| `npm run dev`     | Дев-сервер (Turbopack)       |
| `npm run build`   | Продакшн-сборка              |
| `npm run start`   | Запуск собранного приложения |
| `npm run lint`    | ESLint                       |
| `npm run gen:api` | Регенерация типов из OpenAPI |
