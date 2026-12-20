# Unify — игры для компании

Сборник развлекательных игр для компании (вечеринки, прогулки, поездки, посиделки дома) в едином пиксель-арт хабе с общей базой игроков, **офлайн-ядром** и **автоматическим онлайн-подключением** к облачной базе карточек.

> **Для разработчиков и Codex:** вся архитектура, инварианты версионирования `sw.js`, правила качества карточек, деплой и ближайшие задачи подробно собраны в [AGENTS.md](./AGENTS.md).

## Игры в составе Unify

1. **Alias** — объяснение слов (`5 431` слово, 9 тем, включая отключаемый набор `18+`), команды / пары / дуэли 1 на 1, классический перехват, отрицательный счёт, отмена хода, пауза, последнее слово, словарь толкований, экспорт/импорт истории в JSON.
2. **Правда или действие** — `164` отобранные карточки (`Разогрев` 42, `Весело` 44, `Жарко 18+` 42, `Штрафные фанты` 36) без кринжа, телефонного шпионажа, тостов, «да/нет» и пустых выборов «А или Б». Колесо выбора или по кругу, мгновенный экран выбора после рулетки, ручной таймер обратного отсчёта на 30с, чередование тонов (`light` / `story` / `deep`), свои карты и обмен по коду `UNIFY1:`.
3. **Я никогда не…** — `150` карточек (`Компания`, `Жизненно`, `18+` по 50), счётчик признаний, случайный выбор рассказчика («Кто пояснит?»), свои карты и обмен по коду `UNIFY1:`.

## Общие возможности

- **Одна «Компания» на все игры:** имена вводятся один раз (`#company-dialog`, `unify-company-v1`) и автоматически используются в «Правде или действии», «Я никогда не…», Alias и всех будущих играх.
- **Авто-режим Онлайн / Офлайн:** никакого экрана выбора на входе — приложение само подстраивается под сеть (`src/services/content-provider.js`):
  - **В онлайне** карточки подгружаются батчами с Cloudflare Workers + D1 (`unify-content-api.andreyzabrodin1440p.workers.dev`), а все цифры запаса (`5 431 слово`, `164 карты`, `150 карт`, счётчики `X / Y`, полоски запаса и кнопки сброса) скрыты.
  - **При обрыве связи** (таймаут `2.5с`) или включённом тумблере **`Только офлайн`** в `⚙` игра бесшовно переключается на встроенную и кэшированную базу без потери хода; обратно в онлайн возвращается после 2 стабильных проверок подряд.
- **Семейный режим (`Без 18+`)**, **Не гасить экран (Wake Lock)**, **Вибрация**, **Фоновый уют**, подтверждаемый полный сброс данных, политика конфиденциальности ([privacy.html](./privacy.html)).

## Структура проекта

- `index.html`, `entry.js`, `app.js`, `styles.css`, `sw.js` — PWA-оболочка (без сборщика, строгий CSP, явные версии `?v=NN`).
- `src/games/registry.js` — реестр игр и координаты сцен.
- `src/services/` — `content-provider.js`, `company-roster.js`, `card-deck.js`, `tod-deck.js`, `never-deck.js`, `app-settings.js`, `deck-share.js`, `word-pool.js`, `game-store.js`, `native-bridge.js`, `wake-lock.js`.
- `src/controllers/` — `party-games-controller.js`, `app-system-actions.js`, `alias-game-actions.js`, `setup-actions.js`.
- `src/ui/` — экраны хаба, игр, настроек и 2D Canvas-сцены.
- `src/data/` — встроенные офлайн-колоды `tod-prompts.js` и `never-prompts.js`.
- `backend/` — Cloudflare Workers + D1 API и анти-конвейерная AI-фабрика генерации карточек (подробности в [backend/README.md](./backend/README.md)).
- `android/`, `capacitor.config.json` — Android-обёртка Capacitor (`app.unify.party`).
- `release-kit/` — тексты и графика для RuStore / Google Play ([STORE_LISTING.md](./release-kit/STORE_LISTING.md)).
- `tests/` — юнит-тесты (`node --test`) и Playwright E2E smoke-тест (`tests/e2e-smoke.mjs`).

## Команды

```bash
npm ci                           # Установка зависимостей
npm run build                    # Чистая сборка dist/ по allowlist из sw.js
npm test                         # Все юнит-тесты (включая PWA-манифест и бэкенд)
npm run test:e2e                 # E2E-прогон dist/ в headless Chromium/Chrome
npm run cap:sync                 # Сборка dist/ и синхронизация с android/
node .dev/server.mjs             # Локальная студия предпросмотра (http://127.0.0.1:4173/)
node backend/scripts/export-seed.mjs  # Экспорт локальных колод в backend/seed.sql
```

## Облачный бэкенд (Cloudflare Workers + D1)

- **Worker:** `https://unify-content-api.andreyzabrodin1440p.workers.dev`
- **D1:** `unify-content-db` (`5 745` активных записей: Alias `5 431`, Правда или действие `164`, Я никогда не… `150`)
- **Cron:** `0 4 * * *` (для авто-генерации и `/admin/*` нужно задать секреты `LLM_API_KEY` и `ADMIN_TOKEN` в настройках Worker; см. [backend/README.md](./backend/README.md)).

## Android-сборка и CI

Workflow [`.github/workflows/android-build.yml`](./.github/workflows/android-build.yml) на каждый push в `main` и `alias-2.0`:
1. Прогоняет `npm test`, `npm run cap:sync` и `npm run test:e2e`.
2. Собирает `app-debug.apk`, подписанный `app-release.apk` и подписанный `app-release.aab` (через GitHub Secrets `ANDROID_KEYSTORE_*`).
3. Проверяет подписи (`apksigner verify` + `jarsigner -verify -strict`) и выкладывает все 3 артефакта на 30 дней.

Локальный релизный ключ хранится **вне git** (см. `release-kit/STORE_LISTING.md`).

## Лицензия словаря Alias

Словарные данные Alias основаны на OpenRussian / Wiktextract и распространяются по условиям, описанным в [`word-data-notice.txt`](./word-data-notice.txt).
