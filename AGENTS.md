# AGENTS.md — Handoff & Engineering Guide for Unify

This file is the authoritative context for coding agents (Codex, etc.) continuing development of **Unify** (`app.unify.party`, repo `SpiritSadness/alias`).

**Start here:** [development and acceptance map](docs/engineering.md) · [verified Android release history](CHANGELOG.md). Historical cache labels, counts and proposed steps below describe their named snapshots; they are not current release status or authorization to deploy, upload, publish or enable services.

## 1. Project Snapshot (as of 2026-12-21, cache `unify-static-v62`)

**Unify** is an offline-first, Russian-language party-game collection built as a zero-bundler ES-module PWA wrapped in Capacitor Android (`@capacitor/android` 9.2), paired with a live Cloudflare Workers + D1 backend for anonymized online card fetching and scheduled/admin AI card generation.

### Included Games
1. **Alias** (`src/engine/`, `words.js`, `word-bank.js`, `definitions.js`): `4 164` single-word drawable entries across 9 packs (the 5 431-row archive is preserved for history) (including opt-in `18+`), teams / pairs / versus, classic steals, undo, pause, last word, negative scores allowed, word definitions, local match history & JSON import/export.
2. **Правда или действие** (`src/data/tod-prompts.js`, `src/services/tod-deck.js`): `164` hand-curated cards (`chill`: 22T+20D, `party`: 24T+20D, `hot`: 22T+20D, `fants`: 36). Features spin-the-wheel / circle turn order, immediate Truth/Dare spotlight after spin, always-available **manual** five-minute timer on all cards (never auto-starts during reading), custom cards + `UNIFY1:` share codes, and tone alternation (`light` / `story` / `deep`).
3. **Я никогда не…** (`src/data/never-prompts.js`, `src/services/never-deck.js`): `150` cards across 3 vibes (`company`, `life`, `spicy`, 50 each), confession stepper, random storyteller picker (`Кто пояснит?`), custom cards + `UNIFY1:` share codes.

### Live Infrastructure
- **GitHub Repository:** `https://github.com/SpiritSadness/alias` (push to both `alias-2.0` and `main`; default branch `main`, CI watches both).
- **GitHub Pages (web + privacy policy):** `https://spiritsadness.github.io/alias/` and `https://spiritsadness.github.io/alias/privacy.html`
- **Cloudflare Worker API (live):** `https://unify-content-api.andreyzabrodin1440p.workers.dev`
  - Endpoints: `POST /v1/ping`, `POST /v1/cards`, `GET /admin/stats` (Bearer `ADMIN_TOKEN`), `POST /admin/generate` (Bearer `ADMIN_TOKEN`).
  - Cron: `0 4 * * *` (safely sleeps until `LLM_API_KEY` secret is configured).
  - Config: `backend/wrangler.jsonc` (`compatibility_date: 2026-12-19`, Logs + Traces enabled).
- **Cloudflare D1 DB (live):** `unify-content-db` (`9af6d7b5-02ff-440e-a7c3-f6163508c9fa`, region `eeur`), seeded with **5 745** active rows (`alias`: `5 431`, `never`: `150`, `tod`: `164`).
- **Android Release Signing:** keystore lives **outside git** at `/home/andrey/.config/unify-signing/unify-release.p12` (backup note in `KEYSTORE_BACKUP.txt`). CI reads 4 GitHub Secrets: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`. Never commit `.p12`, `.apk`, `.aab`, `seed.sql`, or secrets.

### Verification Status
- `npm run build`: `dist/ ready: 79 files (2.43 MB)`
- `npm test`: **79 / 79 pass** (`tests/*.test.mjs`, including `backend-factory.test.mjs`, `pwa-manifest.test.mjs`, `unify-tod.test.mjs`, `bug-stress-suite.test.mjs`)
- `npm run test:e2e`: **PASSED (0 errors)** via `playwright-core` using preinstalled system Chromium/Chrome
- Live browser check (`http://127.0.0.1:4173/__app/`): real `200` responses from `/v1/ping` and `/v1/cards`, `16` ToD cards cached in `unify-online-cache-v1`, `0` console/page errors.

---

## 2. Repository Map

| Path | Responsibility |
|---|---|
| `index.html`, `entry.js`, `app.js` | HTML shell (strict CSP!), iframe guard & bootstrap, top-level state/routing/rendering/listeners. `UNIFY_API_ENDPOINT` is defined in `app.js`. |
| `sw.js` | Offline Service Worker cache (release-pinned `CACHE`, allowlist + SHA-256 integrity). |
| `styles.css` | All styling (`.unify-*`, `.tod-*`, `.never-*`, Alias parchment/wood themes). Legacy `.mq-*` classes were removed in v58. |
| `scripts/build-dist.mjs` | Builds `dist/` by copying **only** `sw.js` `FILES` + `sw.js` + `privacy.html` (excludes `backend/`, `tests/`, `.dev/`, `word-bank.json`). |
| `src/games/registry.js` | Single source of truth for game IDs, open actions, views, and 2D world coordinates (`(0,0)` Hub, `(-1,0)` Alias, `(1,0)` ToD, `(0,1)` Never). |
| `src/services/company-roster.js` | Game-agnostic shared Company roster utilities (`COMPANY_PLAYER_PALETTE`, `extractCompanyNames`, `buildCompanySeats`, `pluralPlayersRu`, `formatCompanySummary`). |
| `src/services/content-provider.js` | Online/offline auto-adapter: 2.5s timeout, 2-success recovery hysteresis, prefetch buffer (`batchSize: 16`), persistent cache (`unify-online-cache-v1`, max 500/game), manual `offlineOnly` override. |
| `src/services/card-deck.js` | Shared persistent non-repeating deck engine with optional `prefer` predicate (used for Truth tone alternation) and custom cards. |
| `src/services/tod-deck.js`, `never-deck.js` | Thin game-specific wrappers over `createCardDeck()`. |
| `src/services/app-settings.js` | Persistent settings (`keepAwake`, `hapticsEnabled`, `ambientEnabled`, `hideAdult`, `offlineOnly`). |
| `src/services/deck-share.js` | `UNIFY1:` base64 UTF-8 custom deck encode/decode + validation. |
| `src/services/game-store.js`, `storage.js` | Alias IndexedDB persistence, revision checks, sandbox isolation. |
| `src/controllers/party-games-controller.js` | ToD + Never state, `companyPlayers` state, onboarding modal flow, wheel spin, manual five-minute countdown timer, `contentProvider` prefetch integration, custom decks. |
| `src/controllers/app-system-actions.js` | Hub, settings toggles, info dialogs, PWA install, confirmed full-data reset. |
| `src/controllers/alias-game-actions.js`, `setup-actions.js` | Alias gameplay actions, setup wizard, `applyCompanyToAliasDraft`, `shuffleAliasTeams`. |
| `src/ui/unify-view.js` | Hub, ToD setup/play, Never setup/play, `#company-dialog`, `#unify-settings-dialog`, info/rules/custom modals. |
| `src/ui/setup-view.js`, `home-view.js`, `words-view.js`, `game-view.js`, `stats-view.js` | Alias views (`isOnline` hides word counts/gauges/KPIs on `home`, `setup`, `words`). |
| `src/ui/unify-scene.js`, `ambient-canvas.js` | 2D pixel-art Canvas world scenes (Hub, Alias cabin, ToD fireplace, Never lakeside) and animated transitions. |
| `src/data/tod-prompts.js`, `never-prompts.js` | Bundled offline curated decks (`164` ToD + `150` Never). |
| `backend/` | Cloudflare Worker + D1 schema + anti-conveyor factory (`card-quality.js`, `factory.js`, `worker.js`, `wrangler.jsonc`, `scripts/export-seed.mjs`). |
| `tests/` | `node --test` unit suites + `e2e-smoke.mjs` Playwright smoke test. |
| `android/`, `capacitor.config.json` | Capacitor Android wrapper (`app.unify.party`, conditional PKCS12 release signing). |
| `release-kit/` | RuStore / Google Play texts (`STORE_LISTING.md`), 512×512 icon, 1024×500 banner, raw + framed 1080×1920 screenshots (`builds/` is gitignored). |

---

## 3. Commands

```bash
npm run build                    # Build clean dist/ from sw.js FILES
npm test                         # Run all unit + contract tests (79 tests)
npm run test:e2e                 # Playwright E2E smoke test against dist/ (needs system Chromium/Chrome)
npm run test:lab                 # Observable version of the same smoke test at http://127.0.0.1:4174/
npm run cap:sync                 # Build dist/ + npx cap sync android
npm run build && python3 -m http.server 4173 --bind 127.0.0.1 --directory dist
node backend/scripts/export-seed.mjs  # Regenerate gitignored backend/seed.sql from local decks
```

Note: `http://127.0.0.1:4173` is already listed in `backend/wrangler.jsonc` `ALLOWED_ORIGINS`. In `tests/e2e-smoke.mjs`, requests to `workers.dev` are mocked via `page.route()` so CI stays fast and deterministic (ephemeral ports are not in `ALLOWED_ORIGINS`).

---

## 4. Critical Invariants & Rules (DO NOT BREAK)

### A. Version Query & Service Worker Sync
- There is **no bundler**. Every JS/CSS import uses explicit `?v=NN` query strings.
- Whenever you modify any runtime file (`app.js`, `styles.css`, `src/**`, etc.):
  1. Bump its `?v=NN` everywhere it is imported (follow the import chain up to `entry.js` and `index.html`).
  2. Update `sw.js` `FILES` to match **exactly** and bump `CACHE = 'unify-static-vNN'`.
  3. Rebuild the checked-in manifest: `node scripts/pin-offline.mjs --write`; never replace a previously shipped version in place.
  4. Update imports in `tests/unify-tod.test.mjs` if they use `?v=NN`.
- `tests/pwa-manifest.test.mjs` **enforces** zero missing files and zero conflicting `?v=` versions across the entire dependency graph.

### B. CSP & CORS
- `index.html` enforces a strict `<meta http-equiv="Content-Security-Policy">` — any new external API domain **must** be added to `connect-src`.
- Keep `ALLOWED_ORIGINS` in `backend/wrangler.jsonc` synchronized with any new hosting origin or Capacitor WebView origin.

### C. Data Safety & Backward Compatibility
- Do **not** rename IndexedDB `svoyi-slova-v1`, history export format `svoyi-slova-history-v1`, or the cache cleanup regex `/^(unify-static-|alias-static-|svoyi-slova-static-)/` in `sw.js`.
- Keep the `unify-tod-players-v1` → `unify-company-v1` migration in `party-games-controller.js` (`flushLegacyMigration()` called in `app.js` `init()`).
- Use `companyPlayers` / `#company-dialog` / `open-company` / `company-roster.js` for shared player lists across all current and future games (do not put players back under `tod`).
- In `src/controllers/party-games-controller.js`, do not call `isSandbox()` during constructor before `store` exists in `app.js` (TDZ bug previously caught by E2E).

### D. Online / Offline UX Rules (Explicit Product Decisions)
- **No entry gate / mode picker on launch.** App boots straight into Hub and adapts automatically.
- **Online mode (`isOnline === true`):** show **zero** network badges/dots and **hide all** database counts, deck pills (`X / Y`), `Сброс` buttons, word gauges, KPI grids, and "deck completed" toasts across **all 3 games** (`unify-view.js`, `home-view.js`, `setup-view.js`, `words-view.js`).
- **Offline mode (`isOnline === false`):** show quiet `.unify-offline-note` (`Офлайн · локальная база`) on the Hub and restore local counts/reset controls.
- Manual override toggle **`Только офлайн`** (`offlineOnly`) lives in `⚙ Настройки Unify`.
- **No reactions (`👍 / 👎`)** on cards for now (explicitly deferred by user).

### E. Truth or Dare Content Quality Rules
When editing `src/data/tod-prompts.js` or `backend/src/card-quality.js` / `backend/src/factory.js`:
- Cards must work **anywhere** (home, street, park, car): **no** table/kitchen/room framing, drinks, toasts, napkins, chair swaps.
- **No phone spying** (tabs, search history, gallery, stickers, statuses, battery, wallpaper, pedometer, marketplace cart, calling/texting friends). Only approved exception: blindfolded typing in a note **without sending**.
- **No theatrical cringe** (singing, dancing, runway walks, staring contests, parodies, hugging trees, mime, mirroring).
- **No Yes/No openers** (`Бывало ли…`, `Веришь ли…`, `Приходилось ли…`) and **no bare A-or-B choices**.
- **`hot` ("Жарко 18+") ≠ all romance!** Focus on honest psychology, pride, lies, envy, boundaries, money, work, double standards, regrets (romance capped at `<= 10%`).
- Every Truth carries `tone: 'light' | 'story' | 'deep'`; `tod-deck.js` and `worker.js` alternate tones so heavy questions don't pile up back-to-back.
- Dares & Fants stick strictly to 3 families: (1) **game-rule twists** (e.g., ban on Truth), (2) **serious-face absurd arguments** (e.g., survival item from pocket), (3) **short safe challenges** (e.g., blindfolded typing, word chains, 3-word movie).
- **Cyrillic Regex Gotcha:** JS `\b` does **not** work on Cyrillic! Always use Unicode boundaries `(?<![\p{L}\p{N}])...(?![\p{L}\p{N}])` with `/iu`. Check raw markup before stripping whitespace/symbols.
- When replacing bundled cards in `tod-prompts.js`, give replaced cards **new IDs** so returning users see them fresh immediately.

### F. Dist & Release Discipline
- `scripts/build-dist.mjs` copies only runtime assets listed in `sw.js` `FILES` (+ `sw.js` & `privacy.html`). Adding a new module requires adding it to `sw.js` `FILES`.
- `privacy.html` must always accurately reflect network behavior.

---

## 5. Immediate Next Steps for Codex

1. **Enable AI Card Factory in Cloudflare (owner action required):**
   - Set secrets `LLM_API_KEY` and `ADMIN_TOKEN` in Cloudflare Dashboard → Workers → `unify-content-api` → Settings → Variables and Secrets (or via `npx wrangler secret put`).
   - Test `GET /admin/stats` and `POST /admin/generate`, review generated batches for Russian naturalness, tune `minJudgeScore` / `similarityLimit` if needed.
2. **Client-side online history sync (completed in v62):**
   - Buffered cards call `markSeen` before prefetch. Cached ToD/Never cards join local draws and stats, deduplicated by ID/normalized text. Alias IDs preserve seen state across cache eviction; bucket reset/cycling clears all aliases together. Family filtering and Truth tone preference remain active.
   - The Worker still accepts only the last 80 exclusion IDs; clients additionally reject seen buffered IDs. Do not promise infinite server-side history. Server records are not deleted after draws.
3. **Alias online word fetching:**
   - `worker.js` already supports `game: 'alias'` in `POST /v1/cards`, and `content-provider.js` supports `cachedByGame.alias`. Wire Alias word draws (`src/services/word-pool.js`) to consume server words online if/when expanding beyond `5 431`.
4. **Store Publishing (RuStore / Google Play):**
   - Upload `release-kit/builds/unify-android-release-aab/app-release.aab` (or signed `app-release.apk`) plus assets from `release-kit/` and texts from `release-kit/STORE_LISTING.md`.
   - Note: Cloudflare can occasionally be throttled by some Russian ISPs — offline fallback already protects gameplay; long-term option is a custom domain or VPS proxy.
5. **Visual/UX Polish Ideas:**
   - Consider showing a compact preview of `companyPlayers` on `never-setup` so players immediately see who participates in `Кто пояснит?`.
   - Add a 4th game in Unify by registering it in `src/games/registry.js`, placing its world coords in `unify-scene.js`, and consuming `company-roster.js` + `card-deck.js` + `content-provider.js`.
   - Optional later: subtle online-only `👍/👎` quality signal (deferred by user for now).

## 6. Observable Test Lab

`npm run test:lab` starts a loopback-only observer panel on port 4174 (`LAB_PORT` override). `scripts/test-lab.mjs` rebuilds dist and runs the exported smoke scenario from `tests/e2e-smoke.mjs`, streaming real Chromium screenshots with action logs, assertion checkpoints, pause/step/resume/stop, and adjustable delays. UI assets are in `scripts/test-lab/`; run artifacts go to gitignored `.test-lab/`. Runtime assets and SW versions are unaffected.

The API is mocked exactly as in CI, profiles are ephemeral, and a pause stops future automation actions rather than game timers. This is browser smoke coverage, not Android, live backend, or full production SW offline coverage. Future gameplay regression assertions should live in the shared smoke scenario so CI and observed runs stay aligned.

## 7. Phone controls (v61)

The mobile override at the end of `styles.css` keeps touch targets >=48px, main actions >=56px (Alias scoring >=68px), and ToD/Never questions >=20px. Short-height layouts reduce scenery instead of shrinking controls. Keep the override after compact-height rules. `tests/e2e-mobile.mjs` reuses smoke flows at four portrait phone sizes and one touch landscape size; checks actual rendered geometry and saves screenshots under `.test-lab/mobile/`. It runs through `npm run test:e2e` in CI. Pure test scripts and screenshots never enter the PWA allowlist.

## 8. v62 regressions and product decisions

- ToD/Never use the same fixed-slot header in setup and play. Questions/choice panels precede the responder and `data-party-scene` space; canvas anchors move the real players below cards and follow page scrolling.
- ToD timer is always present on Truth/Dare/Fant cards, manually started at 5:00; no setup opt-in. Pause preserves time, a new card resets it, expiry is signaled once.
- Settings persist numeric `masterVolume`, `buttonVolume`, `effectsVolume`, `ambientVolume` (0–100) alongside existing booleans. Smooth gain ramps, separate channels and a long crossfaded ambient loop avoid abrupt starts/stops and duplicate loops.
- Alias uses one home menu in both resumable/non-resumable states. Setup is vertical-only; decorative holly must remain within the scroll box. Online library hides difficulty/count/reset controls; match difficulty still works.
- `isAliasWord` filters phrases from gameplay pools and counts (4 164 eligible / 5 431 archived). Preserve archived definitions, IDs and old history. Do not delete D1 rows as part of this client-side change.
- Winter canvas repaints its full backing store before camera transforms; victory fireworks stop after the celebration window. E2E injects a diagnostic frame and verifies stale edge pixels are overwritten after zoom-out.
