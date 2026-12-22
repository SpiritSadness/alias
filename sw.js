const CACHE = 'unify-static-v80';
const FILES = [
  './src/services/restore-draft.js?v=80',
  './src/services/family-policy.js?v=80',
  './src/services/party-timer.js?v=80',
  './',
  './index.html',
  './privacy.html',
  './assets/fonts.css?v=80',
  './assets/fonts/alias-font-1.woff2',
  './assets/fonts/alias-font-2.woff2',
  './assets/fonts/alias-font-3.woff2',
  './assets/fonts/alias-font-4.woff2',
  './assets/fonts/alias-font-5.woff2',
  './assets/fonts/alias-font-6.woff2',
  './assets/fonts/alias-font-7.woff2',
  './assets/fonts/alias-font-8.woff2',
  './assets/fonts/alias-font-9.woff2',
  './assets/fonts/alias-font-10.woff2',
  './assets/fonts/alias-font-11.woff2',
  './assets/fonts/alias-font-12.woff2',
  './styles.css?v=80',
  './appearance.js?v=80',
  './entry.js?v=80',
  './app.js?v=80',
  './game-rules.js?v=80',
  './play-modes.js?v=80',
  './history.js?v=80',
  './review.js?v=80',
  './session.js?v=80',
  './storage.js?v=80',
  './navigation.js?v=80',
  './pwa.js?v=80',
  './preferences.js?v=80',
  './words.js?v=80',
  './word-bank.js?v=80',
  './definitions.js?v=80',
  './src/data/tod-prompts.js?v=80',
  './src/data/never-prompts.js?v=80',
  './src/engine/game-state.js?v=80',
  './src/engine/turn-engine.js?v=80',
  './src/engine/party-challenges.js?v=80',
  './src/engine/match-stats.js?v=80',
  './src/services/app-settings.js?v=80',
  './src/services/content-provider.js?v=80',
  './src/services/entitlements.js?v=80',
  './src/services/wake-lock.js?v=80',
  './src/services/native-bridge.js?v=80',
  './src/services/deck-share.js?v=80',
  './src/services/word-pool.js?v=80',
  './src/services/card-deck.js?v=80',
  './src/services/company-roster.js?v=80',
  './src/services/tod-deck.js?v=80',
  './src/services/never-deck.js?v=80',
  './src/services/definitions-loader.js?v=80',
  './src/services/diagnostics.js?v=80',
  './src/services/action-queue.js?v=80',
  './src/services/game-store.js?v=80',
  './src/games/registry.js?v=80',
  './src/controllers/setup-actions.js?v=80',
  './src/controllers/party-games-controller.js?v=80',
  './src/controllers/app-system-actions.js?v=80',
  './src/controllers/alias-game-actions.js?v=80',
  './src/ui/dom.js?v=80',
  './src/ui/home-view.js?v=80',
  './src/ui/stats-view.js?v=80',
  './src/ui/words-view.js?v=80',
  './src/ui/setup-view.js?v=80',
  './src/ui/game-view.js?v=80',
  './src/ui/unify-view.js?v=80',
  './src/ui/dialogs.js?v=80',
  './src/ui/scroll-preserve.js?v=80',
  './src/ui/ambient-canvas.js?v=80',
  './src/ui/unify-scene.js?v=80',
  './src/ui/motion.js?v=80',
  './src/ui/deck-controller.js?v=80',
  './manifest.webmanifest?v=80',
  './icon.svg?v=80',
  './icon-192-v46.png',
  './icon-512-v46.png',
  './icon-maskable-v46.png',
  './apple-touch-icon-v46.png',
  './word-data-notice.txt'
];

// The checked-in manifest is regenerated after editing shipped files.
const INTEGRITY = {"./src/services/restore-draft.js?v=80":"sha256-Fip5EqpB7C72UrpM3Pbrf5l0oLawDIXM+o7YYPHc6BI=","./src/services/family-policy.js?v=80":"sha256-/L0EQ4aiH+ezmPSwpYz30jxFleCf89wVyr+FuNq5fOs=","./src/services/party-timer.js?v=80":"sha256-Y4UGK1f7hbiEvvQkXxeLAI25AODO2lgq68Jac2UpeVI=","./":"sha256-DZuXvRoxmgIHoVkiAo7wbBXTNDJn7etAznXkOPUgvT8=","./index.html":"sha256-DZuXvRoxmgIHoVkiAo7wbBXTNDJn7etAznXkOPUgvT8=","./privacy.html":"sha256-NvO1Fo3dc2tY53Ad333LeICsBN1p645COHenvmmBGnk=","./assets/fonts.css?v=80":"sha256-X7VMX0CJgrearKixVNWHmauO5hMVQNt+yaYO072vS50=","./assets/fonts/alias-font-1.woff2":"sha256-h4mxHZr8P2hsAj7X/0EffzvIOL4LCTNoXPsngxPPfng=","./assets/fonts/alias-font-2.woff2":"sha256-zsuPC8WLmWqCi8CiPigU5KzsM/D1Ma31ZcAkjiQgYeE=","./assets/fonts/alias-font-3.woff2":"sha256-war8coRD3Ofv4pu0H/mf/fD6Emoo/RHrrYPHcaImDJc=","./assets/fonts/alias-font-4.woff2":"sha256-ZAnqL4OYXalKYrV2uk+qh1PjpRLnmm0HKs3bjkJeW6U=","./assets/fonts/alias-font-5.woff2":"sha256-BZm3JUI/y+rAKqnBCNE+ZQwdUZSWyHBbh0q8GjCyE/o=","./assets/fonts/alias-font-6.woff2":"sha256-qIJLMsIEB/PgWzU//ptgZnD/T+iFdK/L7msC4x6rf8Y=","./assets/fonts/alias-font-7.woff2":"sha256-qq1DIueSJ90TEQbgUE0d7ni1MPBa9SeLvzbbNINY+Ns=","./assets/fonts/alias-font-8.woff2":"sha256-1Tnm58AkDxVlsRVjldkU2TIAssO6MSgJgTu2ym+WV4s=","./assets/fonts/alias-font-9.woff2":"sha256-wqINy5Xsj00ejba9Ad/ttmmRP15pHnuqOYGy2Io7muM=","./assets/fonts/alias-font-10.woff2":"sha256-r+yGmX/a9Urx9ZNY+iweKg8dBBRu2tGOXNFB0DhKdUg=","./assets/fonts/alias-font-11.woff2":"sha256-vbKzOrkW6ee0Ltth+K6l9d2DrXc9buTptVZl2viVTOg=","./assets/fonts/alias-font-12.woff2":"sha256-aRzR2bTAzfMaHc8EJZyG+SyF5p9mIqureWTYHjaJBpE=","./styles.css?v=80":"sha256-8fEFmzKQYfgT37fTaa7j5r7apMKt5sn4OwhEMpkXnBA=","./appearance.js?v=80":"sha256-n1f7Zj8BiBCN4F1xAC5eRI8hp4yiJrVOxYPcbU0Ek2E=","./entry.js?v=80":"sha256-1tPetqPLHTTACT1h9PZUeIUaCex3RWaQmMDgV5fCuRc=","./app.js?v=80":"sha256-T8MEhN2al+feS39a/56i4S6hocmTwuS4dlzrUa3MRi8=","./game-rules.js?v=80":"sha256-/rb3TKvPHgZdq4lh7bqBMfqBqiJDfSyL/aB+F06sCk8=","./play-modes.js?v=80":"sha256-MnGLf8Sypb1GOrrg/uqyNWIIKpjPlvPsoNZQWX5+72A=","./history.js?v=80":"sha256-m+FmoZq0okgxYWoqwRJa33mC0jB3liWGuLGlMyor5P0=","./review.js?v=80":"sha256-2ICVa2p24RRXY8DUj/jOxhwvNwIzDhU017cNfGfpk1U=","./session.js?v=80":"sha256-Ux2ysWnK5YmxYT+hIIw78ROTD2vUTinSkY1kWPKFMck=","./storage.js?v=80":"sha256-fXho6NDtzUcPrqVaHr0CZrLXIjbX583OOCOuiuJ/wsA=","./navigation.js?v=80":"sha256-aWjl7XXzapyZwmz/qqtskK9U5JumgXuuiiK3KobYN50=","./pwa.js?v=80":"sha256-pa1XZjour+Ar0t9rQm0HJ+PLRyDzcs7vNR5y3GKNuuo=","./preferences.js?v=80":"sha256-c+3Fa3BsoAJrPtDEiVZA1KaRKgieX2k+kB3n2r8VUqM=","./words.js?v=80":"sha256-fpSUnFbNsNOz727cB/EbMnyoBkd6k72FoLceRssPvHo=","./word-bank.js?v=80":"sha256-PfkknTVIvhN5xIX/SWXZ0+1CWE9Nagz7Ve5n5U1bkGs=","./definitions.js?v=80":"sha256-b6K8DDQfbbznO3mvxMWpnLCsn572KhkpLUBigKKAQUY=","./src/data/tod-prompts.js?v=80":"sha256-0eCv22nox79Xo5+DA8cWG1CMptk+5L4kplUBm+RSUXU=","./src/data/never-prompts.js?v=80":"sha256-uL3fQ0+e0popjDlHwUcie79LZiXZ2jY4kA7XNloNKG4=","./src/engine/game-state.js?v=80":"sha256-EcDsru4Macj/OY6RNCAqT3AeZS+PuIuApaaMKvbb8CQ=","./src/engine/turn-engine.js?v=80":"sha256-bVMaWEBcT9Ty8PqQuUiglvyLxhhGqxDnKhQnn6iijQU=","./src/engine/party-challenges.js?v=80":"sha256-8za4daToR27YTwP1VrGs+f/68S9AETa7nP6NZCuv+4g=","./src/engine/match-stats.js?v=80":"sha256-F0aDDDY8OrjT8uaThAs+mALrmDu9WGejbilNBdelXxc=","./src/services/app-settings.js?v=80":"sha256-zOKujGuifoeGP4MHx0mEUaLHBIkZQ7Bm0DgPc6naJyM=","./src/services/content-provider.js?v=80":"sha256-Pkj6eCZH3gph9py9NBbzZiUcy6kEcQqaAidpJcTi7oA=","./src/services/entitlements.js?v=80":"sha256-rIbUWA9fSYuir+YxwvtNNH4Vj+1imDkfc0zW9uRKmlI=","./src/services/wake-lock.js?v=80":"sha256-a/IiqVDlMw3gjcC6ts6pP/33YFUg7+Syz0aN8vE3TRg=","./src/services/native-bridge.js?v=80":"sha256-CnxlPfh5Znc3DH/poRIhnkEjX0O/pRNy3QdkI2YPkqQ=","./src/services/deck-share.js?v=80":"sha256-UX0P4obJYUt+0kACQY02o5vLs9EVOeXvp2nFJ0wlLDE=","./src/services/word-pool.js?v=80":"sha256-EMQ9Og3RHBIzs//oO6X2SNhAWSTKpdEh1yGlbMjOPGU=","./src/services/card-deck.js?v=80":"sha256-a40IrCYGNGigc60AJ4fHwVEveTtDfN5GAaYUVIBrl18=","./src/services/company-roster.js?v=80":"sha256-NvW4aZ8YqjrswaDNyFAlwomJBA6bO5ErxbMHz1sR5Xg=","./src/services/tod-deck.js?v=80":"sha256-IiGM4JMN5rX9lsg8yyDeRvMWvwtwv2ZmWVRx/TWnOyQ=","./src/services/never-deck.js?v=80":"sha256-WGOlDs+Jctm81CYNljS7McZQ6MWEIR2PbDD6wL7h9K0=","./src/services/definitions-loader.js?v=80":"sha256-rHqZ4xYnWGRmjnAlt8PBtXTkHxz86iRrCFhtk4dDmqI=","./src/services/diagnostics.js?v=80":"sha256-RlKRLbpkm7E+PVKOenjVMND1q1VentSZQop4YusnnjY=","./src/services/action-queue.js?v=80":"sha256-ym/hpwCuEHhv0nLRwwcy9Hk2sBOn6kb25epaLl2mJz4=","./src/services/game-store.js?v=80":"sha256-Smdw1nhgSIFe0m8i6Qz8iDi1k8NgtpYA4WcuLw1aLNg=","./src/games/registry.js?v=80":"sha256-tGFbfA15fVtXf1zqMmwnc13BgIOV3NsTSSc9E7/qE98=","./src/controllers/setup-actions.js?v=80":"sha256-eb2SZFfr/plkd5dibvYBttpWLYPJYJs0PEZByjJfI/s=","./src/controllers/party-games-controller.js?v=80":"sha256-dT+nnSgum9pJpXg3cQZYfvke9qbcP6AZg7FPb9xkmYM=","./src/controllers/app-system-actions.js?v=80":"sha256-FhQQUHigTez85Fc9/lZEcQZBltQn3kMVn5olPluZUHo=","./src/controllers/alias-game-actions.js?v=80":"sha256-eBb6nOZ/Z3KEmA+tB8CT9oM01/YObk0SnYoUCfJYwNQ=","./src/ui/dom.js?v=80":"sha256-LRvedG1HJLwvqiqQ5F9+3uPvrkQgciYqAq5saCTxq6Y=","./src/ui/home-view.js?v=80":"sha256-I31Y3ZN16rKHlfeJhHmTA5wbSMM94etDWn90Qmb8j/8=","./src/ui/stats-view.js?v=80":"sha256-3cZ1uPDt9/TqARqRJVaSO0P+20WOAo94HrW8RRZereE=","./src/ui/words-view.js?v=80":"sha256-+t7uifDiBpd8GjhZLw6irSUFaUh8jJAE8y4X6vy6TC8=","./src/ui/setup-view.js?v=80":"sha256-AKsOO7UTjQoe6gUDpIp4RPRlLk8Drikc0forwmR246g=","./src/ui/game-view.js?v=80":"sha256-GHUyCQsbf2MfAbG5OB5Hup9GazOfYukV0tfnJekHiaE=","./src/ui/unify-view.js?v=80":"sha256-X1jBNFGcXGGpePQFqK9x6/0V5uaHKnBKWtcZUbzZYEc=","./src/ui/dialogs.js?v=80":"sha256-Wv9pvpHLmq/DoXMjry2clAQ0UUwbjiBe5PQE5bL/n1A=","./src/ui/scroll-preserve.js?v=80":"sha256-Egc1nU+3NKJ60jm3ly5tXIP7BQUyYLGR/uNkrdW+e28=","./src/ui/ambient-canvas.js?v=80":"sha256-hfbp0AJElZRfevJ+ZS46LFi0OlBAuGmXM41Zc9MblnA=","./src/ui/unify-scene.js?v=80":"sha256-GUJ7z72s0Bi6p1mDEV+dqQJzv5Lcv6MI/gyprkI5aj4=","./src/ui/motion.js?v=80":"sha256-9umEG5FL9CNXcA9w6OGgntGJimgqUVhBiqSjytejZk4=","./src/ui/deck-controller.js?v=80":"sha256-MaTzJPnf0x+tXHrijuymrDbxgyswybs9BdGoPalp09E=","./manifest.webmanifest?v=80":"sha256-+VESfjUkuAdn3k4Rd8qy9L8wr/YWEA023dlEku6yctY=","./icon.svg?v=80":"sha256-GzqGfrxjOSOeRaXsBMYd21o2VMUgitbJeKlUvaFHKKQ=","./icon-192-v46.png":"sha256-uHu9l6oc4yaX5+EJ5gZSCmqDqdq7OJkCHv2KpykgGUM=","./icon-512-v46.png":"sha256-Jw+hXa0Rfsc92JwbTmsbSEFgXAqKA38O2MS+7RB7ZhU=","./icon-maskable-v46.png":"sha256-gYyn392MFt9kQ/BuoeGsoyrAPHQA5QyGcJlOuE3KEog=","./apple-touch-icon-v46.png":"sha256-DQNjBloASjg5GBWkRwLiqhZ9MRdsEol9JapcSABy99A=","./word-data-notice.txt":"sha256-IvhHAR5fbASFlMijP3b8zS/iREX0vCkluqK975Ezivc="}; // generated by scripts/pin-offline.mjs
// Frozen manifests for the two real predecessor builds that did not install a self-describing cache.
const SHIPPED_PREDECESSORS = {"62":{"./src/services/party-timer.js?v=62":"sha256-Y4UGK1f7hbiEvvQkXxeLAI25AODO2lgq68Jac2UpeVI=","./":"sha256-KiLnN5GGAgd9BptgqUIMzagGdupiwDbWpJk+g/J0W8o=","./index.html":"sha256-KiLnN5GGAgd9BptgqUIMzagGdupiwDbWpJk+g/J0W8o=","./privacy.html":"sha256-NvO1Fo3dc2tY53Ad333LeICsBN1p645COHenvmmBGnk=","./assets/fonts.css?v=30":"sha256-X7VMX0CJgrearKixVNWHmauO5hMVQNt+yaYO072vS50=","./assets/fonts/alias-font-1.woff2":"sha256-h4mxHZr8P2hsAj7X/0EffzvIOL4LCTNoXPsngxPPfng=","./assets/fonts/alias-font-2.woff2":"sha256-zsuPC8WLmWqCi8CiPigU5KzsM/D1Ma31ZcAkjiQgYeE=","./assets/fonts/alias-font-3.woff2":"sha256-war8coRD3Ofv4pu0H/mf/fD6Emoo/RHrrYPHcaImDJc=","./assets/fonts/alias-font-4.woff2":"sha256-ZAnqL4OYXalKYrV2uk+qh1PjpRLnmm0HKs3bjkJeW6U=","./assets/fonts/alias-font-5.woff2":"sha256-BZm3JUI/y+rAKqnBCNE+ZQwdUZSWyHBbh0q8GjCyE/o=","./assets/fonts/alias-font-6.woff2":"sha256-qIJLMsIEB/PgWzU//ptgZnD/T+iFdK/L7msC4x6rf8Y=","./assets/fonts/alias-font-7.woff2":"sha256-qq1DIueSJ90TEQbgUE0d7ni1MPBa9SeLvzbbNINY+Ns=","./assets/fonts/alias-font-8.woff2":"sha256-1Tnm58AkDxVlsRVjldkU2TIAssO6MSgJgTu2ym+WV4s=","./assets/fonts/alias-font-9.woff2":"sha256-wqINy5Xsj00ejba9Ad/ttmmRP15pHnuqOYGy2Io7muM=","./assets/fonts/alias-font-10.woff2":"sha256-r+yGmX/a9Urx9ZNY+iweKg8dBBRu2tGOXNFB0DhKdUg=","./assets/fonts/alias-font-11.woff2":"sha256-vbKzOrkW6ee0Ltth+K6l9d2DrXc9buTptVZl2viVTOg=","./assets/fonts/alias-font-12.woff2":"sha256-aRzR2bTAzfMaHc8EJZyG+SyF5p9mIqureWTYHjaJBpE=","./styles.css?v=62":"sha256-wLlV/pbC2GOcLEbukdH4qns2VnVWfB6ir9giY43j+/c=","./appearance.js?v=30":"sha256-n1f7Zj8BiBCN4F1xAC5eRI8hp4yiJrVOxYPcbU0Ek2E=","./entry.js?v=62":"sha256-9tUCrsaBNfylekGblh849hXmEJPZcXOdmEav2dgdCS8=","./app.js?v=62":"sha256-0DWMvVY6q2e39VKFOvvdEZJrxEWVmKT4YDyX593uO9M=","./game-rules.js?v=62":"sha256-bhZwEXlBAv7a2w6oDoQD0XuV/ed7h6ALhJmUc1Hft4M=","./play-modes.js?v=43":"sha256-MnGLf8Sypb1GOrrg/uqyNWIIKpjPlvPsoNZQWX5+72A=","./history.js?v=41":"sha256-qqvzo+Y7mcuq2/XmQCclCwdZnDmfPQNpSqRXBKQyiSY=","./review.js?v=41":"sha256-2ICVa2p24RRXY8DUj/jOxhwvNwIzDhU017cNfGfpk1U=","./session.js?v=43":"sha256-Ux2ysWnK5YmxYT+hIIw78ROTD2vUTinSkY1kWPKFMck=","./storage.js?v=62":"sha256-9/hVlA56jDrMP1grbUjhwJT1jY8Kplp9NXz1XQhX7lE=","./navigation.js?v=46":"sha256-aWjl7XXzapyZwmz/qqtskK9U5JumgXuuiiK3KobYN50=","./pwa.js?v=62":"sha256-vIBsYUsg7SFkP3nrhARvT5i4JecO5Wh6g0HrjVsd3Ec=","./preferences.js?v=62":"sha256-c+3Fa3BsoAJrPtDEiVZA1KaRKgieX2k+kB3n2r8VUqM=","./words.js?v=41":"sha256-pYcs0Mz0Ap/04v/TBoWXHpvaXrXaB6RjpRslC+j8Kjw=","./word-bank.js?v=41":"sha256-PfkknTVIvhN5xIX/SWXZ0+1CWE9Nagz7Ve5n5U1bkGs=","./definitions.js?v=41":"sha256-b6K8DDQfbbznO3mvxMWpnLCsn572KhkpLUBigKKAQUY=","./src/data/tod-prompts.js?v=57":"sha256-0eCv22nox79Xo5+DA8cWG1CMptk+5L4kplUBm+RSUXU=","./src/data/never-prompts.js?v=46":"sha256-uL3fQ0+e0popjDlHwUcie79LZiXZ2jY4kA7XNloNKG4=","./src/engine/game-state.js?v=62":"sha256-m9UJVPCUHLbkPzirbXYYju/PptT9Ku4dSWC2ZOlTIdg=","./src/engine/turn-engine.js?v=62":"sha256-IjDlGbi00bJzCX7y0UFtzKMdLVxqQ+KDoO/lvFqcdYQ=","./src/engine/party-challenges.js?v=41":"sha256-iBcXh16V7+DRUgXCQZ29NYHjp0XTFl42azbeWjsCmwY=","./src/engine/match-stats.js?v=62":"sha256-pyh9Ys5kKO/HzoaAoBUA3adlju/oPHX0M0UkMEAdKco=","./src/services/app-settings.js?v=62":"sha256-kt+pUo7UFKN6BIy0cRtE9s4/zYSsaz9Ns3PsVXehIRk=","./src/services/content-provider.js?v=59":"sha256-OV0V//1T3H/2/ox8aq5D3YWYVDXI/BnOFtpKLDMb1XQ=","./src/services/entitlements.js?v=47":"sha256-rIbUWA9fSYuir+YxwvtNNH4Vj+1imDkfc0zW9uRKmlI=","./src/services/wake-lock.js?v=47":"sha256-a/IiqVDlMw3gjcC6ts6pP/33YFUg7+Syz0aN8vE3TRg=","./src/services/native-bridge.js?v=49":"sha256-CnxlPfh5Znc3DH/poRIhnkEjX0O/pRNy3QdkI2YPkqQ=","./src/services/deck-share.js?v=47":"sha256-UX0P4obJYUt+0kACQY02o5vLs9EVOeXvp2nFJ0wlLDE=","./src/services/word-pool.js?v=62":"sha256-OpC6+iCAjbQ7Ubi2KUpi38RPYpTLTSadLec8iYImpI0=","./src/services/card-deck.js?v=62":"sha256-vzV58rT6CphFw2TyTfWyxyo0vxQoQaBg8buGVlCqcaY=","./src/services/company-roster.js?v=58":"sha256-NvW4aZ8YqjrswaDNyFAlwomJBA6bO5ErxbMHz1sR5Xg=","./src/services/tod-deck.js?v=62":"sha256-ZGX/501VBFbbBuUiiQUGhZmxqh33mD9ydxbjZK9XJ4c=","./src/services/never-deck.js?v=62":"sha256-6L3KkMJUUgndYVuo9sajj5q70NUibqRWUW1Uqd49S8E=","./src/services/definitions-loader.js?v=51":"sha256-liLWbqVCaxw0RrNYjbLcDLnznGaTJ9vgjhJSiDOKloQ=","./src/services/diagnostics.js?v=41":"sha256-RlKRLbpkm7E+PVKOenjVMND1q1VentSZQop4YusnnjY=","./src/services/action-queue.js?v=41":"sha256-ym/hpwCuEHhv0nLRwwcy9Hk2sBOn6kb25epaLl2mJz4=","./src/services/game-store.js?v=62":"sha256-bE9avlL0TaEB9tEeIFwAeY2VPrLW2Ygqh6fPpQT8utY=","./src/games/registry.js?v=51":"sha256-tGFbfA15fVtXf1zqMmwnc13BgIOV3NsTSSc9E7/qE98=","./src/controllers/setup-actions.js?v=62":"sha256-HtO5K8sioHeHolEns3x1N+BJpwzTNPq6o37Z1nDurrs=","./src/controllers/party-games-controller.js?v=62":"sha256-K0fqXjymPvixx0slYFtDCvgQyRzoNsh/+qsqrd94uZ4=","./src/controllers/app-system-actions.js?v=59":"sha256-tqdX8riOQFTaDLfzABgP2lBbEzGcaRP++FUECs9HnnI=","./src/controllers/alias-game-actions.js?v=62":"sha256-vummxPoINdV2PSIZbZXM5YSQtB1RALQoDEfDR4r9vVo=","./src/ui/dom.js?v=62":"sha256-UMlzJpIAyS6x9oq7wMt5zWI3KxhjUcwtRZCWKs0TYSA=","./src/ui/home-view.js?v=62":"sha256-QPtrjmwwsPHGQQ0bFr58+HWAsYFN+GFRt6SOwBIlXnA=","./src/ui/stats-view.js?v=62":"sha256-vdlCAlq/yBDa9W8SuasdBhZw+xV0bsWHQScwx2Gh1fo=","./src/ui/words-view.js?v=62":"sha256-mlBgQ7dikN/tRbvgurcn2qTYCDXxcHHWoCeY55iZI38=","./src/ui/setup-view.js?v=62":"sha256-TZ5E9WG9AQlUcL0Gy3cFpKPqkhdsECvRs3gczLgd9zc=","./src/ui/game-view.js?v=62":"sha256-B/rodj83YoZ/yzsBKumbi1klGtW/cQasXzfeCZE3zxc=","./src/ui/unify-view.js?v=62":"sha256-D6MJM9PLyxGNAj6yz97xNTzIrHcSQp8Jb7WwkKh8n00=","./src/ui/dialogs.js?v=62":"sha256-g4rbHmNwzvfFWDSEOeQtXmKfLkQHm4jSHHxTJBjOWRs=","./src/ui/scroll-preserve.js?v=38":"sha256-Egc1nU+3NKJ60jm3ly5tXIP7BQUyYLGR/uNkrdW+e28=","./src/ui/ambient-canvas.js?v=62":"sha256-vVec8sqAxJ0Y5zJLRAeFm/1U9BU1obFlC9hCLbUO/zY=","./src/ui/unify-scene.js?v=62":"sha256-GUJ7z72s0Bi6p1mDEV+dqQJzv5Lcv6MI/gyprkI5aj4=","./src/ui/motion.js?v=47":"sha256-9umEG5FL9CNXcA9w6OGgntGJimgqUVhBiqSjytejZk4=","./src/ui/deck-controller.js?v=28":"sha256-AOgAwvIKG1T6paqIS/tPNrnR1UG0H32Gyxt79uMluxA=","./manifest.webmanifest?v=46":"sha256-SWaVmTTJEVVbm31sxxrKdT87/pzdZzcYUyzlaqn22RU=","./icon.svg?v=46":"sha256-GzqGfrxjOSOeRaXsBMYd21o2VMUgitbJeKlUvaFHKKQ=","./icon-192-v46.png":"sha256-uHu9l6oc4yaX5+EJ5gZSCmqDqdq7OJkCHv2KpykgGUM=","./icon-512-v46.png":"sha256-Jw+hXa0Rfsc92JwbTmsbSEFgXAqKA38O2MS+7RB7ZhU=","./icon-maskable-v46.png":"sha256-gYyn392MFt9kQ/BuoeGsoyrAPHQA5QyGcJlOuE3KEog=","./apple-touch-icon-v46.png":"sha256-DQNjBloASjg5GBWkRwLiqhZ9MRdsEol9JapcSABy99A=","./word-data-notice.txt":"sha256-IvhHAR5fbASFlMijP3b8zS/iREX0vCkluqK975Ezivc="},"67":{"./src/services/restore-draft.js?v=67":"sha256-HOQSjaqOCnnUw+mUdm9vscafsxexgE0Y1U5RUQeGhyw=","./src/services/family-policy.js?v=67":"sha256-/L0EQ4aiH+ezmPSwpYz30jxFleCf89wVyr+FuNq5fOs=","./src/services/party-timer.js?v=67":"sha256-Y4UGK1f7hbiEvvQkXxeLAI25AODO2lgq68Jac2UpeVI=","./":"sha256-GhAy5LIjrTeNiHAc/i24nI38bU5nPX1tKJObVdcU9IQ=","./index.html":"sha256-GhAy5LIjrTeNiHAc/i24nI38bU5nPX1tKJObVdcU9IQ=","./privacy.html":"sha256-NvO1Fo3dc2tY53Ad333LeICsBN1p645COHenvmmBGnk=","./assets/fonts.css?v=67":"sha256-X7VMX0CJgrearKixVNWHmauO5hMVQNt+yaYO072vS50=","./assets/fonts/alias-font-1.woff2":"sha256-h4mxHZr8P2hsAj7X/0EffzvIOL4LCTNoXPsngxPPfng=","./assets/fonts/alias-font-2.woff2":"sha256-zsuPC8WLmWqCi8CiPigU5KzsM/D1Ma31ZcAkjiQgYeE=","./assets/fonts/alias-font-3.woff2":"sha256-war8coRD3Ofv4pu0H/mf/fD6Emoo/RHrrYPHcaImDJc=","./assets/fonts/alias-font-4.woff2":"sha256-ZAnqL4OYXalKYrV2uk+qh1PjpRLnmm0HKs3bjkJeW6U=","./assets/fonts/alias-font-5.woff2":"sha256-BZm3JUI/y+rAKqnBCNE+ZQwdUZSWyHBbh0q8GjCyE/o=","./assets/fonts/alias-font-6.woff2":"sha256-qIJLMsIEB/PgWzU//ptgZnD/T+iFdK/L7msC4x6rf8Y=","./assets/fonts/alias-font-7.woff2":"sha256-qq1DIueSJ90TEQbgUE0d7ni1MPBa9SeLvzbbNINY+Ns=","./assets/fonts/alias-font-8.woff2":"sha256-1Tnm58AkDxVlsRVjldkU2TIAssO6MSgJgTu2ym+WV4s=","./assets/fonts/alias-font-9.woff2":"sha256-wqINy5Xsj00ejba9Ad/ttmmRP15pHnuqOYGy2Io7muM=","./assets/fonts/alias-font-10.woff2":"sha256-r+yGmX/a9Urx9ZNY+iweKg8dBBRu2tGOXNFB0DhKdUg=","./assets/fonts/alias-font-11.woff2":"sha256-vbKzOrkW6ee0Ltth+K6l9d2DrXc9buTptVZl2viVTOg=","./assets/fonts/alias-font-12.woff2":"sha256-aRzR2bTAzfMaHc8EJZyG+SyF5p9mIqureWTYHjaJBpE=","./styles.css?v=67":"sha256-2kAYZVBZKwOXPlNCxqG2YJsX+jW8iWmcNmDjXqb2O5o=","./appearance.js?v=67":"sha256-n1f7Zj8BiBCN4F1xAC5eRI8hp4yiJrVOxYPcbU0Ek2E=","./entry.js?v=67":"sha256-CBrqxMPv4HoGLROJqtwdf/gy3PlW0gpnlk+YXjpj3Tk=","./app.js?v=67":"sha256-oYIdfLw7N4AwL1iMMYcx6Ycev/CTwG6klIMfhA6sh/8=","./game-rules.js?v=67":"sha256-Wv7bXuJ2A1bIvrRHJ6pYtcUEF/I1K5cP+jVSX5reRHM=","./play-modes.js?v=67":"sha256-MnGLf8Sypb1GOrrg/uqyNWIIKpjPlvPsoNZQWX5+72A=","./history.js?v=67":"sha256-vRD0brV1VMeXE0FRjo+pHy3A59meJE3NY1jPHeh9WE0=","./review.js?v=67":"sha256-2ICVa2p24RRXY8DUj/jOxhwvNwIzDhU017cNfGfpk1U=","./session.js?v=67":"sha256-Ux2ysWnK5YmxYT+hIIw78ROTD2vUTinSkY1kWPKFMck=","./storage.js?v=67":"sha256-7y2+CHLG39QISqXVA6cB55FWMMrViyXeLXoEhwTf8cw=","./navigation.js?v=67":"sha256-aWjl7XXzapyZwmz/qqtskK9U5JumgXuuiiK3KobYN50=","./pwa.js?v=67":"sha256-K8SGxYzVClpsucd8rwaNQ+/MtFaKSUcBAshfvFArY2o=","./preferences.js?v=67":"sha256-c+3Fa3BsoAJrPtDEiVZA1KaRKgieX2k+kB3n2r8VUqM=","./words.js?v=67":"sha256-ToINORyAC0CbOAisIwdw0DVcCzI4OQbZ1KIT3X5hIKs=","./word-bank.js?v=67":"sha256-PfkknTVIvhN5xIX/SWXZ0+1CWE9Nagz7Ve5n5U1bkGs=","./definitions.js?v=67":"sha256-b6K8DDQfbbznO3mvxMWpnLCsn572KhkpLUBigKKAQUY=","./src/data/tod-prompts.js?v=67":"sha256-0eCv22nox79Xo5+DA8cWG1CMptk+5L4kplUBm+RSUXU=","./src/data/never-prompts.js?v=67":"sha256-uL3fQ0+e0popjDlHwUcie79LZiXZ2jY4kA7XNloNKG4=","./src/engine/game-state.js?v=67":"sha256-Omju9aTzEg/Tmc7ismqYXURYlps0vRQQ9pbdNE2BJu8=","./src/engine/turn-engine.js?v=67":"sha256-6L2kiZoJ3ViJcNBHd/dlZLMTix4l5YYGK7GfKAxR1ME=","./src/engine/party-challenges.js?v=67":"sha256-vBBUlJrcc9ZTcDcx8epzlZy/nPgUX/w0TkNV4+Pt3hY=","./src/engine/match-stats.js?v=67":"sha256-H/YX9kJogmPUNcVt8IpDhJQ1fYwgOtA5CU4bMkMmyM4=","./src/services/app-settings.js?v=67":"sha256-zOKujGuifoeGP4MHx0mEUaLHBIkZQ7Bm0DgPc6naJyM=","./src/services/content-provider.js?v=67":"sha256-Pkj6eCZH3gph9py9NBbzZiUcy6kEcQqaAidpJcTi7oA=","./src/services/entitlements.js?v=67":"sha256-rIbUWA9fSYuir+YxwvtNNH4Vj+1imDkfc0zW9uRKmlI=","./src/services/wake-lock.js?v=67":"sha256-a/IiqVDlMw3gjcC6ts6pP/33YFUg7+Syz0aN8vE3TRg=","./src/services/native-bridge.js?v=67":"sha256-CnxlPfh5Znc3DH/poRIhnkEjX0O/pRNy3QdkI2YPkqQ=","./src/services/deck-share.js?v=67":"sha256-UX0P4obJYUt+0kACQY02o5vLs9EVOeXvp2nFJ0wlLDE=","./src/services/word-pool.js?v=67":"sha256-oAT3l+EULNmvxXYfHWdRe9OVVxtloSASHq5GegZnlxo=","./src/services/card-deck.js?v=67":"sha256-a40IrCYGNGigc60AJ4fHwVEveTtDfN5GAaYUVIBrl18=","./src/services/company-roster.js?v=67":"sha256-NvW4aZ8YqjrswaDNyFAlwomJBA6bO5ErxbMHz1sR5Xg=","./src/services/tod-deck.js?v=67":"sha256-sQ112gypubY6+N+qlHaoJ/sHE82YYS/lgIq3Ix009t8=","./src/services/never-deck.js?v=67":"sha256-sGIeyuhg4lTLLAvXxvgZ45XDEVDYR+T69WJEJ3cihzY=","./src/services/definitions-loader.js?v=67":"sha256-S6LhokYkWd1VJpRtYm/NrXQQ9YOPL1AM1eJ7J+2m2o4=","./src/services/diagnostics.js?v=67":"sha256-RlKRLbpkm7E+PVKOenjVMND1q1VentSZQop4YusnnjY=","./src/services/action-queue.js?v=67":"sha256-ym/hpwCuEHhv0nLRwwcy9Hk2sBOn6kb25epaLl2mJz4=","./src/services/game-store.js?v=67":"sha256-GwBDbjNMAV7VKodH0a5c4GIkOQIaGN2+3wU1XSCKCEA=","./src/games/registry.js?v=67":"sha256-tGFbfA15fVtXf1zqMmwnc13BgIOV3NsTSSc9E7/qE98=","./src/controllers/setup-actions.js?v=67":"sha256-CwpDYZhhVPOHFeTJfCVxt1MoJuw9ShGyJKCBxefySLE=","./src/controllers/party-games-controller.js?v=67":"sha256-kqD/Q9DsZtehVOVUuakFrd9qn1iWoMPphVFE08ok4AQ=","./src/controllers/app-system-actions.js?v=67":"sha256-nf6508EYhW4r5Sy7MDJnVM0uAL5iXApJNZdYazANxo4=","./src/controllers/alias-game-actions.js?v=67":"sha256-T+Q1gsT8lCuDsNIU5moTHNjRfyJWFecWAFgJfRoi03U=","./src/ui/dom.js?v=67":"sha256-/wH9J2qcnF5N8b9kAcL+5HvZElUvCup+lEDsoNgfdH0=","./src/ui/home-view.js?v=67":"sha256-b3BCliYDX6bUGcDyPPDx9J2TcWhyMAu9p2pTXlcUiqE=","./src/ui/stats-view.js?v=67":"sha256-to0Hqt8OlQREEYC+yWfUEAo20svAxhG8ZZUDXDcJQxs=","./src/ui/words-view.js?v=67":"sha256-C+Rwg1DMuGya3ALtheEnxuXO/bFDo+O5r/xHmW0kWBk=","./src/ui/setup-view.js?v=67":"sha256-W8lbksLgnSEPYItQh6P0DabGcKi9ucLQaDZ31xgWaPE=","./src/ui/game-view.js?v=67":"sha256-WXbyzGHILOR2WIuqK1oIKYx4TGMI4nbVXW7j5C1j3Jc=","./src/ui/unify-view.js?v=67":"sha256-JokzcDgc8sPbm8Yl5c+j+/7pdfWQzHieK2wM3t7x6hM=","./src/ui/dialogs.js?v=67":"sha256-DDJ/Qrtd0O+MeZ9zmbCMSorUUH97fCfuUvuldEBoHT8=","./src/ui/scroll-preserve.js?v=67":"sha256-Egc1nU+3NKJ60jm3ly5tXIP7BQUyYLGR/uNkrdW+e28=","./src/ui/ambient-canvas.js?v=67":"sha256-2AYfkkoPg9ajd2GT6nLSefwAyQ5rPW4hngXq8y4wm60=","./src/ui/unify-scene.js?v=67":"sha256-GUJ7z72s0Bi6p1mDEV+dqQJzv5Lcv6MI/gyprkI5aj4=","./src/ui/motion.js?v=67":"sha256-9umEG5FL9CNXcA9w6OGgntGJimgqUVhBiqSjytejZk4=","./src/ui/deck-controller.js?v=67":"sha256-NDU6vX9exGIdXbtQ2OLqR7I/acJS/rZpPwV3Vf3sEq4=","./manifest.webmanifest?v=67":"sha256-FUHE+3pn/aQ4gT0WcTrwjn/3LdCTGBXi0L/qDIsSp5w=","./icon.svg?v=67":"sha256-GzqGfrxjOSOeRaXsBMYd21o2VMUgitbJeKlUvaFHKKQ=","./icon-192-v46.png":"sha256-uHu9l6oc4yaX5+EJ5gZSCmqDqdq7OJkCHv2KpykgGUM=","./icon-512-v46.png":"sha256-Jw+hXa0Rfsc92JwbTmsbSEFgXAqKA38O2MS+7RB7ZhU=","./icon-maskable-v46.png":"sha256-gYyn392MFt9kQ/BuoeGsoyrAPHQA5QyGcJlOuE3KEog=","./apple-touch-icon-v46.png":"sha256-DQNjBloASjg5GBWkRwLiqhZ9MRdsEol9JapcSABy99A=","./word-data-notice.txt":"sha256-IvhHAR5fbASFlMijP3b8zS/iREX0vCkluqK975Ezivc="}};
const VERSION = CACHE.replace('unify-static-v','');
const scope = new URL(self.registration.scope);
const indexUrl = new URL('index.html',scope).href;
const urls = new Set(FILES.map(f=>new URL(f,scope).href));
const upgrades = new Map();

const archiveKey = new URL('.unify-cache-contents',scope).href;
const pinCache = 'unify-client-pins:'+scope.pathname;
const clientPins = new Map(), bundles=new Map(), prefix='unify-static-v';
const pinUrl=id=>new URL('.unify-client/'+encodeURIComponent(id),scope).href;
const verKey=k=>k.startsWith(prefix)&&/^\d+$/.test(k.slice(prefix.length))?k.slice(prefix.length):null;
async function describe(version) {
  if(!version||!/^\d+$/.test(version)||!await caches.has(prefix+version))return null;
  const cache=await caches.open(prefix+version);
  let entries=version===VERSION?INTEGRITY:SHIPPED_PREDECESSORS[version]||bundles.get(version);
  if(!entries){
    try{
      const data=await (await cache.match(archiveKey)).json();
      if(data.version!==version||data.scope!==scope.href||!data.entries?.['./index.html']||!data.entries?.['./entry.js?v='+version])return null;
      if(!Object.entries(data.entries).every(([f,hash])=>f.startsWith('./')&&new URL(f,scope).href.startsWith(scope.href)&&/^sha256-[A-Za-z0-9+/]{43}=$/.test(hash)))return null;
      entries=data.entries;bundles.set(version,entries);
    }catch{return null;}
  }
  return {version,cache,entries};
}
async function inspect(version,deep=false) {
  const bundle=await describe(version);if(!bundle)return null;
  const {cache,entries}=bundle,keys=new Set((await cache.keys()).map(r=>r.url));
  const files=Object.entries(entries).map(([f,digest])=>[new URL(f,scope).href,digest]);
  if(!files.every(([id])=>keys.has(id)))return null;
  if(deep){
    // Each cold navigation verifies one immutable kit, never a cross-cache
    // union. No network or personal data is needed (2.5 MB for this release).
    const valid=await Promise.all(files.map(async([url,expected])=>{
      const response=await cache.match(url);if(!response?.ok)return false;
      const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',await response.arrayBuffer()));
      return 'sha256-'+btoa(String.fromCharCode(...bytes))===expected;
    }));
    if(!valid.every(Boolean))return null;
  }
  return bundle;
}
async function ready(){return Boolean(await inspect(VERSION));}
async function chooseBundle(deep=false){
  const current=await inspect(VERSION,deep);if(current)return current;
  const versions=(await caches.keys()).map(verKey).filter(v=>v&&Number(v)<Number(VERSION)).sort((a,b)=>Number(b)-Number(a));
  for(const v of versions){const old=await inspect(v,deep);if(old)return old;}
  return null;
}
async function remember(id,version){
  if(!id||clientPins.get(id)===version)return;clientPins.set(id,version);
  try{const c=await caches.open(pinCache);await c.put(pinUrl(id),new Response(version));}catch{/* memory remains valid for this worker */}
}
async function remembered(id){
  if(!id)return null;if(clientPins.has(id))return clientPins.get(id);
  try{const c=await caches.open(pinCache),r=await c.match(pinUrl(id));const v=r&&await r.text();if(v&&/^\d+$/.test(v)){clientPins.set(id,v);return v;}}catch{}
  return null;
}
async function trimPins(){
  const live=new Set((await windows()).map(c=>c.id)),cache=await caches.open(pinCache);
  for(const r of await cache.keys()){const id=decodeURIComponent(new URL(r.url).pathname.split('/').pop());if(!live.has(id)){clientPins.delete(id);await cache.delete(r);}}
}
// A later cold activation can release obsolete caches of this scope only.
// Never remove a fallback to "repair" an incomplete active/waiting build.
async function reclaimCold(){
  if((await windows()).length||!await inspect(VERSION,true))return;
  const versions=(await caches.keys()).map(verKey).filter(v=>v&&Number(v)<Number(VERSION)).sort((a,b)=>Number(b)-Number(a));
  let kept=0;
  for(const v of versions){
    const kit=await inspect(v,true);
    if(!kit)continue; // do not touch unknown/cache storage from another scope
    if(kept++<2)continue;
    if((await windows()).length)return;
    const keys=await kit.cache.keys();
    if(keys.every(r=>r.url.startsWith(scope.href)))await caches.delete(prefix+v);
  }
}
async function windows() {
  return (await self.clients.matchAll({type:'window',includeUncontrolled:true}))
    .filter(c=> c.url.startsWith(scope.href) && new URL(c.url).origin===scope.origin);
}

self.addEventListener('install', event => {
  // Cache.addAll commits the list atomically. SRI verifies actual bytes, including
  // index.html; a 200 fallback document is not a successful JS download.
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    await cache.addAll(FILES.map(f=>new Request(new URL(f,scope),{
      cache:'reload', integrity:INTEGRITY[f], credentials:'same-origin'
    })));
    if (!await ready()) throw Error('Incomplete build');
    await cache.put(archiveKey,new Response(JSON.stringify({version:VERSION,scope:scope.href,entries:INTEGRITY})));
    // No implicit skipWaiting. Existing windows keep playing.
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const chosen=await chooseBundle(true);
    if(!chosen)return; // navigation supplies a truthful unavailable page
    await self.clients.claim();
    // Never evict the last usable kit when a waiting cache was damaged.
    // Clean closed-client bookkeeping only; keep fallbacks across generations.
    try{await trimPins();await reclaimCold();}catch{}
  })());
});

self.addEventListener('message', event => {
  const port=event.ports?.[0],source=event.source,msg=event.data;
  if (!port || !['OFFLINE_STATUS','PREPARE_UPDATE','APPLY_UPDATE'].includes(msg?.type)) return;
  event.waitUntil((async()=>{
    let reply={ready:false,version:VERSION,reason:'incomplete'};
    try {
      if (!await inspect(VERSION,true)){
        if(msg.type==='OFFLINE_STATUS'){
          const fallback=await chooseBundle(true);
          if(fallback)reply.fallback={ready:true,version:fallback.version};
        }
        return;
      }
      if (msg.type==='OFFLINE_STATUS') { reply={ready:true,version:VERSION}; return; }
      const list=await windows();
      if (!source?.id || list.length!==1 || list[0].id!==source.id) { reply.reason='windows'; return; }
      if (msg.type==='PREPARE_UPDATE') {
        upgrades.clear();
        const token=crypto.randomUUID();
        upgrades.set(source.id,{token,end:Date.now()+15000});
        reply={ready:true,version:VERSION,token};
      } else {
        const grant=upgrades.get(source.id);upgrades.delete(source.id);
        if (!grant || grant.token!==msg.token || Date.now()>grant.end || msg.version!==VERSION) { reply.reason='expired';return; }
        await self.skipWaiting();
        reply={ready:true,version:VERSION};
      }
    } catch { reply={ready:false,version:VERSION,reason:'unavailable'}; }
    finally { port.postMessage(reply); }
  })());
});

// Navigation binds a document (and its unversioned assets) to one complete
// bundle. An old script may never be substituted under a new script URL.
const shippedPaths=new Set([...Object.keys(INTEGRITY),...Object.values(SHIPPED_PREDECESSORS).flatMap(Object.keys)].map(f=>new URL(f,scope).pathname));
const rel=u=>'./'+u.href.slice(scope.href.length);
async function unpinnedKit(requestUrl,referrer){
  // A tab already running before clients.claim() did not navigate through
  // this worker. Only bind it if EXACT resource + referring graph member
  // unambiguously identify one *complete* kit. A resource's ?v belongs to the
  // file; v62 legitimately contains ?v=30, ?v=41 and ?v=43 side by side.
  const path=rel(requestUrl);
  const from=referrer&&referrer.href.startsWith(scope.href)?rel(referrer):null;
  const requireRef=from && referrer.pathname!==scope.pathname && referrer.pathname!==new URL(indexUrl).pathname;
  const candidates=[];
  for(const name of await caches.keys()){
    const version=verKey(name);if(!version)continue;
    const candidate=await describe(version);
    if(!candidate||!Object.hasOwn(candidate.entries,path)||(requireRef&&!Object.hasOwn(candidate.entries,from)))continue;
    if(await inspect(version,true))candidates.push(candidate);
    if(candidates.length>1)return null; // ambiguous provenance: do not guess
  }
  return candidates[0]||null;
}
self.addEventListener('fetch',event=>{
  const req=event.request,u=new URL(req.url);
  if(req.method!=='GET'||u.origin!==scope.origin||!u.href.startsWith(scope.href))return;
  const navigation=req.mode==='navigate' && [scope.pathname,new URL(indexUrl).pathname].includes(u.pathname);
  const known=urls.has(u.href),requested=u.searchParams.get('v');
  if(!navigation&&!known&&!shippedPaths.has(u.pathname)&&!(/^\d+$/.test(requested||'')&&/\.(?:js|css|webmanifest|svg)$/.test(u.pathname)))return;
  event.respondWith((async()=>{
    if(navigation){
      const chosen=await chooseBundle(true);
      if(!chosen)return new Response('<!doctype html><html lang="ru"><meta charset="utf-8"><title>Unify офлайн</title><h1>Не удалось открыть Unify офлайн</h1><p>Полной сохранённой версии нет. Подключитесь к сети, чтобы загрузить приложение. Данные игры не удалены.</p></html>',{status:503,headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store'}});
      await remember(event.resultingClientId,chosen.version);
      return (await chosen.cache.match(indexUrl))||Response.error();
    }
    const id=event.clientId;
    const pinned=await remembered(id);
    const referrer=req.referrer?new URL(req.referrer,scope):null;
    const kit=pinned?await describe(pinned):id?await unpinnedKit(u,referrer):await chooseBundle(true);
    // Verify membership of the complete URL (including its original query)
    // exclusively in this document's selected release. Do not query another
    // release even when the file is absent in this one.
    if(!kit || !Object.hasOwn(kit.entries,rel(u)))return Response.error();
    if(id)await remember(id,kit.version);
    return (await kit.cache.match(u.href))||Response.error();
  })());
});
