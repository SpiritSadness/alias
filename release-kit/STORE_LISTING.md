# Unify — Карточка магазина и пакет публикации (v1.0)

Ниже собраны готовые тексты, параметры анкет и пути к файлам для публикации **Unify** в **RuStore**, **Google Play**, **AppGallery** и **Xiaomi GetApps**.

---

## 1. Файлы сборки и графика в папке `release-kit/`

- **Установочный подписанный APK (для теста на телефоне и RuStore при необходимости):**
  `release-kit/builds/unify-android-release-apk/app-release.apk`
- **Релизный подписанный App Bundle (основной файл для RuStore / Google Play):**
  `release-kit/builds/unify-android-release-aab/app-release.aab`
- **Отладочный APK (резервный):**
  `release-kit/builds/unify-android-debug-apk/app-debug.apk`
- **Иконка магазина (`512×512` PNG):** `release-kit/store-icon-512.png`
- **Промо-баннер / Feature Graphic (`1024×500` PNG):** `release-kit/feature-graphic-1024x500.png`
- **Оформленные скриншоты (`1080×1920` PNG):** `release-kit/screenshots-store/` (`01`–`06`)
- **Чистые скриншоты интерфейса (`1080×1920` PNG):** `release-kit/screenshots-raw/` (`01`–`06`)

### Где хранится ваш ключ подписи Android
> [!IMPORTANT]
> Релизный сертификат и пароль лежат **вне репозитория**, чтобы не утечь в Git:
> - Ключ: `/home/andrey/.config/unify-signing/unify-release.p12` (`PKCS12`, alias `unify-release`)
> - Пароль и отпечатки: `/home/andrey/.config/unify-signing/KEYSTORE_BACKUP.txt`
> - SHA-1: `67:73:19:61:AB:41:2B:DF:1A:06:B7:14:F9:46:CC:7D:7E:69:A7:79`
> - SHA-256: `98:BF:C1:00:BF:44:0B:8A:FE:C8:F7:07:1D:68:90:FE:E5:EA:3A:F6:06:FB:BD:52:51:89:40:45:68:6A:74:E1`
>
> Скопируйте папку `/home/andrey/.config/unify-signing/` на флешку или в облачный сейф — этим ключом должны подписываться все будущие обновления в RuStore.

---

## 2. Карточка приложения (Русский — для RuStore / AppGallery / Google Play RU)

### Название приложения (до 30–50 символов)
- **Короткий вариант (Google Play, до 30 символов):** `Unify — игры для компании`
- **Расширенный вариант (RuStore, до 50 символов):** `Unify: Alias, Правда или действие, Я никогда не`

### Краткое описание (до 80 символов)
`Сборник игр для компаний: Alias, Правда или действие и Я никогда не без сети.`

*(Длина: 79 символов — помещается в лимит 80 символов Google Play и RuStore.)*

### Полное описание

```text
Unify — уютный сборник развлекательных игр для компаний, вечеринок, поездок и посиделок с друзьями. Три любимые настольные и разговорные игры собраны на одном экране, работают полностью без интернета и хранят общий состав вашей компании.

ЧТО ВНУТРИ UNIFY

1. Alias (Объясняй слова)
• Более 5 430 слов и выражений в 9 тематических наборах — от лёгкого разогрева до 18+
• Команды, пары «каждый с каждым» и дуэли 1 на 1
• Выбор правил: классический перехват, штраф за пропуск, последнее слово, игра по раундам или до целевых очков
• Задания на ход для оживления раунда, пауза, отмена случайного нажатия и словарь значений прямо после хода

2. Правда или действие
• 150 отборных вопросов, заданий и штрафных фантов
• Три уровня настроения у камина: «Разогрев», «Весело» и «Жарко 18+»
• Колесо выбора игрока или игра по кругу, необязательный таймер на 30 секунд
• Добавляйте собственные карточки и обменивайтесь колодами по коду с друзьями

3. Я никогда не…
• 150 жизненных и смелых утверждений для обсуждений и историй
• Счётчик признаний за столом и случайный выбор того, кто расскажет историю («Кто пояснит?»)
• Поддержка своих карточек и кодов для обмена

УДОБНО ДЛЯ КОМПАНИИ
• Общая «Компания на вечер»: введите имена друзей один раз и переходите между играми без повторного ввода
• Работает полностью офлайн — берите на дачу, в поезд, самолёт или бар
• Семейный режим (18+ скрывается в один клик в настройках ⚙)
• Никакой регистрации и навязчивой рекламы посреди раунда

Приятного вечера с Unify!
```

### Что нового (Версия `1.0`)
```text
Первый релиз Unify!
• Хаб для компаний с общей базой игроков
• Alias (5 431 слово, 9 тем, перехваты, статистика)
• Правда или действие (150 карточек, колесо выбора, свои карты и фанты)
• Я никогда не… (150 карточек, счётчик признаний, выбор рассказчика)
• Полная работа без интернета и Семейный режим
```

### Теги / ключевые слова
`игры для компании, алиас, alias, правда или действие, я никогда не, игры для вечеринки, настольные игры, офлайн, фанты, крокодил`

---

## 3. Store Listing (English — for Google Play Global / fallback)

### App Name (up to 30 chars)
`Unify — Party Games Hub`

### Short Description (up to 80 chars)
`Offline party games collection: Alias, Truth or Dare & Never Have I Ever.`

### Full Description
```text
Unify is a cozy collection of offline party games designed for friends, house parties, road trips, and game nights — all unified in one atmospheric hub with a shared player roster.

INCLUDED GAMES (Russian interface & decks)
• Alias — team and pair word-guessing game with 5,431 words across 9 lively packs, classic steal rounds, undo, pause, definitions, and custom rules.
• Truth or Dare — 150 prompts and forfeit challenges with 3 heat levels (Chill, Party, Hot 18+), spin-the-wheel player picker, and shareable custom decks.
• Never Have I Ever — 150 conversation prompts with confession counter and storyteller picker.

HIGHLIGHTS
• Shared "Company" roster across all games
• 100% offline-ready — no internet required
• Family Mode toggle in Settings to hide 18+ content
• No account sign-in or mid-round ad interruptions
```

---

## 4. Ответы для модерации и анкет магазинов

- **Package ID / Bundle ID:** `app.unify.party`
- **Версия / Build:** `1.0` (`versionCode: 1`)
- **Ссылка на Политику конфиденциальности:** `https://spiritsadness.github.io/alias/privacy.html`
- **Категория (Google Play):** Игры → Настольные игры (Games → Board) *или* Развлечения / Словесные игры
- **Категория (RuStore):** Игры → Настольные / Карточные / Викторины и словесные
- **Доступ к приложению:** Открыт полностью, авторизация и тестовый логин не требуются.
- **Безопасность данных (Data Safety):**
  - *Собирает или передаёт ли приложение данные третьим лицам?* → **Нет**.
  - Все имена игроков, статистика партий, настройки и свои колоды хранятся **только локально на устройстве** (`localStorage` / `IndexedDB`) и могут быть полностью удалены кнопкой «Сбросить все данные» в настройках приложения.
- **Возрастной рейтинг:**
  - Рекомендуется указать **16+ / 18+** (в зависимости от требований конкретного стора), так как в стандартном наборе есть необязательные взрослые категории «18+ / Жарко 18+» (с пометкой, что в настройках есть «Семейный режим», скрывающий весь 18+ контент).
