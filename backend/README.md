# Unify Content API (`Cloudflare Workers + D1`)

Лёгкий бэкенд для онлайн-режима Unify с гибридной фабрикой карточек:
- **Общая база D1** (мгновенная выдача по фильтрам без повторов, без утечки размера базы на клиент).
- **Анти-конвейерная фабрика (`src/factory.js`)**: матрица осей (`12` углов подачи × `14` якорь-тем), запрет заезженных зачинов из последних 160 карт, детерминированный код-фильтр (дубли, Jaccard-схожесть, `да/нет`, `А/Б`, кринж/телефоны/тосты) и **второй проход LLM-судьи** (оставляет только `>= 7.5 / 10`).
- **Авто-пополнение по расписанию** (Cron раз в день доливает самую маленькую корзину).
- Любой OpenAI-совместимый API (`LLM_BASE_URL` + `LLM_MODEL`): Gemini, OpenAI, OpenRouter, Groq, DeepSeek. **Ключ живёт только на сервере.**

## Текущий прод-деплой (Cloudflare)
- **Worker URL:** `https://unify-content-api.andreyzabrodin1440p.workers.dev`
- **D1 Database:** `unify-content-db` (`9af6d7b5-02ff-440e-a7c3-f6163508c9fa`, регион `eeur`, залито `5 431` Alias + `164` ToD + `150` Never = **5 745 записей**)
- **Cron:** `0 4 * * *` (автоматически спит, пока не задан секрет `LLM_API_KEY`)
- **Конфиг:** [wrangler.jsonc](./wrangler.jsonc) (`compatibility_date: 2026-12-19`, Logs + Traces включены)

### Что осталось включить для живой AI-генерации паков
Задайте секреты через Dashboard Cloudflare → Workers → `unify-content-api` → Settings → Variables and Secrets (или CLI):
- `LLM_API_KEY` — ключ Gemini / OpenAI / OpenRouter / Groq / DeepSeek (совместимо с `LLM_BASE_URL` и `LLM_MODEL`)
- `ADMIN_TOKEN` — любой длинный случайный токен для `/admin/stats` и `/admin/generate` (пока он не задан, админка безопасно отвечает `401`)

## Повторный деплой / локальная разработка

```bash
cd backend
npx wrangler d1 execute unify-content-db --remote --file=./schema.sql
node ./scripts/export-seed.mjs
npx wrangler d1 execute unify-content-db --remote --file=./seed.sql
npx wrangler secret put LLM_API_KEY
npx wrangler secret put ADMIN_TOKEN
npx wrangler deploy
```

## Ручной запуск фабрики и статистика

```bash
# Статистика корзин и последних прогонов генерации
curl -H "Authorization: Bearer <ADMIN_TOKEN>" https://<WORKER_URL>/admin/stats

# Сгенерировать свежую пачку в выбранную корзину
curl -X POST https://<WORKER_URL>/admin/generate \
  -H "Authorization: Bearer <ADMIN_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"game":"tod","tier":"hot","kind":"truth","candidateCount":18,"keepMax":10}'
```

## Важные заметки перед релизом
- **Политика конфиденциальности:** в момент подключения живого `endpoint` обновите `privacy.html` и Data Safety в RuStore/Google Play (обезличенные запросы карточек без аккаунтов и персональных данных).
- **Доступность из РФ:** Cloudflare периодически замедляется у отдельных провайдеров. Наше авто-переключение на офлайн полностью страхует игру, а при необходимости Worker легко вынести на свой домен или VPS-прокси.
- **Ограничение запросов:** в панели Cloudflare включите простое правило Rate Limiting на `/v1/cards` (например, `60 req/min` на IP).
