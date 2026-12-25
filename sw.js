const CACHE = 'unify-static-v98';
const FILES = [
  './assets/menu-music/firefly-stream.ogg',
  './assets/menu-music/falling-leaf-path-autumnly-town.ogg',
  './assets/menu-music/autumn-valley.ogg',
  './assets/menu-music/misty-clearing.ogg',
  './assets/menu-music/cozy-fall-shop.ogg',
  './assets/menu-music/scarlet-woods.ogg',
  './assets/menu-music/source-manifest.json',
  './assets/menu-music/LICENSE.txt',
  './src/services/menu-playlist.js?v=98',
  './src/services/menu-music-tracks.js?v=93',
  './assets/ui-sfx/back.wav',
  './assets/ui-sfx/cancel.wav',
  './assets/ui-sfx/close.wav',
  './assets/ui-sfx/confirm.wav',
  './assets/ui-sfx/error.wav',
  './assets/ui-sfx/forward.wav',
  './assets/ui-sfx/open.wav',
  './assets/ui-sfx/positive.wav',
  './assets/ui-sfx/select-a.wav',
  './assets/ui-sfx/select-b.wav',
  './assets/ui-sfx/switch-off.wav',
  './assets/ui-sfx/switch-on.wav',
  './assets/ui-sfx/tap-round.wav',
  './assets/ui-sfx/tap-soft.wav',
  './assets/ui-sfx/tap-wood.wav',
  './assets/ui-sfx/LICENSE-Kenney.txt',
  './assets/ui-sfx/source-manifest.json',
  './src/services/ui-sounds.js?v=93',
  './assets/danetki-office-route.svg',
  './assets/hub/hub-01-dom-v2.webp',
  './assets/hub/hub-02-kafe-v2.webp',
  './assets/hub/hub-03-koster-v2.webp',
  './assets/hub/hub-04-veranda-v2.webp',
  './assets/hub/hub-05-derevnya-v2.webp',
  './src/services/hub-scenery.js?v=87',
  './src/ui/hub-backdrop.js?v=97',
  './src/ui/hub-ambient.js?v=97',
  './src/ui/game-guides.js?v=93',
  './src/ui/company-viewport.js?v=90',
  './src/ui/settings-features.js?v=95',
  './src/services/danetki.js?v=92',
  './src/data/danetki-cards.js?v=86',
  './src/ui/danetki-view.js?v=98',
  './styles-danetki.css?v=97',
  './src/services/restore-draft.js?v=93',
  './src/services/family-policy.js?v=82',
  './src/services/party-timer.js?v=82',
  './',
  './index.html',
  './privacy.html',
  './assets/fonts.css?v=82',
  './assets/fonts/LICENSE-ibmplexmono.txt',
  './assets/fonts/LICENSE-play.txt',
  './assets/fonts/LICENSE-pressstart2p.txt',
  './assets/fonts/LICENSE-rubik.txt',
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
  './styles.css?v=97',
  './appearance.js?v=82',
  './entry.js?v=98',
  './startup.js?v=90',
  './app.js?v=98',
  './game-rules.js?v=82',
  './play-modes.js?v=82',
  './history.js?v=82',
  './review.js?v=82',
  './session.js?v=82',
  './storage.js?v=93',
  './navigation.js?v=97',
  './pwa.js?v=93',
  './preferences.js?v=98',
  './words.js?v=82',
  './word-bank.js?v=82',
  './definitions.js?v=82',
  './src/data/tod-prompts.js?v=82',
  './src/data/never-prompts.js?v=82',
  './src/engine/game-state.js?v=93',
  './src/engine/turn-engine.js?v=93',
  './src/engine/party-challenges.js?v=82',
  './src/engine/match-stats.js?v=93',
  './src/services/app-settings.js?v=98',
  './src/services/content-provider.js?v=82',
  './src/services/entitlements.js?v=97',
  './src/services/wake-lock.js?v=82',
  './src/services/native-bridge.js?v=82',
  './src/services/deck-share.js?v=93',
  './src/services/word-pool.js?v=82',
  './src/services/card-deck.js?v=93',
  './src/services/company-roster.js?v=82',
  './src/services/tod-deck.js?v=93',
  './src/services/never-deck.js?v=93',
  './src/services/definitions-loader.js?v=82',
  './src/services/diagnostics.js?v=82',
  './src/services/action-queue.js?v=82',
  './src/services/game-store.js?v=93',
  './src/games/registry.js?v=97',
  './src/controllers/setup-actions.js?v=98',
  './src/controllers/party-games-controller.js?v=98',
  './src/controllers/app-system-actions.js?v=93',
  './src/controllers/alias-game-actions.js?v=98',
  './src/ui/dom.js?v=98',
  './src/ui/home-view.js?v=98',
  './src/ui/stats-view.js?v=98',
  './src/ui/words-view.js?v=98',
  './src/ui/setup-view.js?v=98',
  './src/ui/game-view.js?v=98',
  './src/ui/unify-view.js?v=98',
  './src/ui/dialogs.js?v=98',
  './src/ui/scroll-preserve.js?v=97',
  './src/ui/ambient-canvas.js?v=97',
  './src/ui/unify-scene.js?v=97',
  './src/ui/motion.js?v=83',
  './src/ui/deck-controller.js?v=83',
  './manifest.webmanifest?v=87',
  './icon.svg?v=87',
  './icon-192-v87.png',
  './icon-512-v87.png',
  './icon-maskable-v87.png',
  './apple-touch-icon-v87.png',
  './word-data-notice.txt',
  './assets/extra/assoc-icon.svg',
  './assets/extra/assoc.svg',
  './assets/extra/choice-icon.svg',
  './assets/extra/choice.svg',
  './assets/extra/croc-icon.svg',
  './assets/extra/croc.svg',
  './assets/extra/five-icon.svg',
  './assets/extra/five.svg',
  './assets/extra/spy-icon.svg',
  './assets/extra/spy.svg',
  './assets/extra/truths-icon.svg',
  './assets/extra/truths.svg',
  './assets/extra/twenty-icon.svg',
  './assets/extra/twenty.svg',
  './assets/extra/who-icon.svg',
  './assets/extra/who.svg',
  './assets/hub-winter/cabin.webp',
  './assets/hub-winter/cafe.webp',
  './assets/hub-winter/campfire.webp',
  './assets/hub-winter/veranda.webp',
  './assets/hub-winter/winterVillage.webp',
  './src/data/extra/assoc.js?v=97',
  './src/data/extra/choice.js?v=97',
  './src/data/extra/croc.js?v=97',
  './src/data/extra/five.js?v=97',
  './src/data/extra/spy.js?v=97',
  './src/data/extra/twenty.js?v=97',
  './src/data/extra/who.js?v=97',
  './src/games/extra/assoc.js?v=98',
  './src/games/extra/choice.js?v=98',
  './src/games/extra/croc.js?v=97',
  './src/games/extra/five.js?v=97',
  './src/games/extra/meta.js?v=97',
  './src/games/extra/modules.js?v=98',
  './src/games/extra/party-a-kit.js?v=97',
  './src/games/extra/runtime.js?v=97',
  './src/games/extra/spy.js?v=97',
  './src/games/extra/truths.js?v=98',
  './src/games/extra/twenty.js?v=98',
  './src/games/extra/who.js?v=97',
  './src/services/season.js?v=97',
  './src/ui/extra-view.js?v=98',
  './src/ui/extra-world.js?v=97',
  './src/ui/snow-field.js?v=97',
  './styles-extra.css?v=97',
  './assets/extra/routes/assoc-base.svg',
  './assets/extra/routes/assoc-far.svg',
  './assets/extra/routes/assoc-mid.svg',
  './assets/extra/routes/assoc-near.svg',
  './assets/extra/routes/choice-base.svg',
  './assets/extra/routes/choice-far.svg',
  './assets/extra/routes/choice-mid.svg',
  './assets/extra/routes/choice-near.svg',
  './assets/extra/routes/croc-base.svg',
  './assets/extra/routes/croc-far.svg',
  './assets/extra/routes/croc-mid.svg',
  './assets/extra/routes/croc-near.svg',
  './assets/extra/routes/five-base.svg',
  './assets/extra/routes/five-far.svg',
  './assets/extra/routes/five-mid.svg',
  './assets/extra/routes/five-near.svg',
  './assets/extra/routes/spy-base.svg',
  './assets/extra/routes/spy-far.svg',
  './assets/extra/routes/spy-mid.svg',
  './assets/extra/routes/spy-near.svg',
  './assets/extra/routes/truths-base.svg',
  './assets/extra/routes/truths-far.svg',
  './assets/extra/routes/truths-mid.svg',
  './assets/extra/routes/truths-near.svg',
  './assets/extra/routes/twenty-base.svg',
  './assets/extra/routes/twenty-far.svg',
  './assets/extra/routes/twenty-mid.svg',
  './assets/extra/routes/twenty-near.svg',
  './assets/extra/routes/who-base.svg',
  './assets/extra/routes/who-far.svg',
  './assets/extra/routes/who-mid.svg',
  './assets/extra/routes/who-near.svg',
  './assets/extra/scene-anchors.json',
  './assets/extra/scene-snow-zones.json',
  './assets/extra/routes/route-layers.json',
  './assets/danetki-office-route-winter.svg',
];

// The checked-in manifest is regenerated after editing shipped files.
const INTEGRITY = {"./assets/menu-music/firefly-stream.ogg":"sha256-kTe0R+dB+0/alNN/HqgUo/u7AJP6OhCjH4QOWJAbG9A=","./assets/menu-music/falling-leaf-path-autumnly-town.ogg":"sha256-Ava/523mMMmI+F5uWfy7myKWrQGR4xK3sss/TxGCBlE=","./assets/menu-music/autumn-valley.ogg":"sha256-LLtSvGg98uuR78j7JGtkqQCtNKvlKx1fvaBFzkFQJvQ=","./assets/menu-music/misty-clearing.ogg":"sha256-WMh5IfSnG1UAqHWcAdNMd56e4cOqRHf5SCIGhAmWY8k=","./assets/menu-music/cozy-fall-shop.ogg":"sha256-GrXY8B4MEnt1etxGyJBBrV1kSW+cyyouI6xa06wBo8M=","./assets/menu-music/scarlet-woods.ogg":"sha256-tJhUTi1rqjMG+IBqiW30M2FvkmZqAULD1cfwnXG8090=","./assets/menu-music/source-manifest.json":"sha256-aHglEaMfXJxtir/IfVqzqgUOTxKBhlhB/xSTtjWwjN8=","./assets/menu-music/LICENSE.txt":"sha256-k+7cD0eLhcdtaYmJjdvF9BDcNJZAWGQLQem0ebpF7Oc=","./src/services/menu-playlist.js?v=98":"sha256-yZ+acS5xgfUEg72TQB/pPrKNGq4KEAgs9BUpjW4r6oI=","./src/services/menu-music-tracks.js?v=93":"sha256-HXrE4ASH7qEmUPPdLTn0Zc/fjiL7WP2JAEK8gnsCCi8=","./assets/ui-sfx/back.wav":"sha256-MH/ZyW29UE873dc5oq+xIbJtdfkiT4jBxHQkgh6zdU4=","./assets/ui-sfx/cancel.wav":"sha256-UsVYJfpyS+Hy1dmqVx3v9n57fJJUXbK5GjEuGMh8iF8=","./assets/ui-sfx/close.wav":"sha256-W6BBc7AchxprDK1cU6mgYRiFovJbTDC7ZhiboycRrEc=","./assets/ui-sfx/confirm.wav":"sha256-PzZ4yq0PzgFAQwICP6OBJ5y7O8LhRoII4BSfRR5lpeQ=","./assets/ui-sfx/error.wav":"sha256-O94lSrPMJTIj8CAHrAZUid3m+Fk4hRVWJn5VFVpPR2Y=","./assets/ui-sfx/forward.wav":"sha256-uEPFZ0Yh8artrt56eVsOuDhesdHIf3MqObm5XdBjqi8=","./assets/ui-sfx/open.wav":"sha256-BXN5WMjAFZb5vG0H7TtnkDoFhrWLlieb0p81HDwS7Ko=","./assets/ui-sfx/positive.wav":"sha256-+HsYktBY1PQL7LgTjcMv83+g8u1gKr0oB6kuK3QjRwY=","./assets/ui-sfx/select-a.wav":"sha256-bYTvmoVVdaBkcP4mtUMg7zAeGOaHSYGRGTcpXnCUdQI=","./assets/ui-sfx/select-b.wav":"sha256-XECLmNOPzM12XRT6LSpxHvUg3Xnx1AihHtpELqyF54o=","./assets/ui-sfx/switch-off.wav":"sha256-umN2NBNh7Wgdsvr0j0czRRCCC7vmVzB/9Ucn1bB9IUI=","./assets/ui-sfx/switch-on.wav":"sha256-QEV+qA8bBNkXQH2EubTzMuGZDpd7jNMb0eiHk0ixsDM=","./assets/ui-sfx/tap-round.wav":"sha256-kc+214RmGtPGP3OW0Z1CHiKz3pOii2xshYFMe1/pR1k=","./assets/ui-sfx/tap-soft.wav":"sha256-NCAn1R2S3dZ6U+aAlV5oB8Mxq8OiRDR/WqJV+34AuuI=","./assets/ui-sfx/tap-wood.wav":"sha256-yRhppaAwOXQV6rrcK254St5pSgALp1BWhlBQjykFpLY=","./assets/ui-sfx/LICENSE-Kenney.txt":"sha256-zvv367UbAuz0dIsREtXGotBKoOqC6IXnRoC2LqbTpxI=","./assets/ui-sfx/source-manifest.json":"sha256-Ta7ZM+Eze01yaXr6iAOd9twYkIRF9yHCGSgULpRWOJ8=","./src/services/ui-sounds.js?v=93":"sha256-crq5rNSArA2+8EamdEiU6wZLgJmmNJ4i7iCHZSPJuEQ=","./assets/danetki-office-route.svg":"sha256-OX6KUbryqZgERiYDL6O4xuftLfTP7F4l2IUnwmb0gWA=","./assets/hub/hub-01-dom-v2.webp":"sha256-mFKOXoTTmfTtBAhVRTFRG7tKCwrSlzuC+a2Evay8fJQ=","./assets/hub/hub-02-kafe-v2.webp":"sha256-PyDQPMbk/25En60Kx8rhKwbnF/ENAHlzta5+kRmlC4g=","./assets/hub/hub-03-koster-v2.webp":"sha256-W+2mipoOd8YL7oWjn1bsMYh9y5D/Mv6XgFTaACiqK50=","./assets/hub/hub-04-veranda-v2.webp":"sha256-TeQOtFnH4piBWD+mfKY27S5qnVp4NGxJssaH/1fWEDo=","./assets/hub/hub-05-derevnya-v2.webp":"sha256-1kRuq0yeNh3I9MppJVBkiNV4vveA2HmeoUidB0nud/Y=","./src/services/hub-scenery.js?v=87":"sha256-AdoZu9ulOY++zy/V2fEIlPB1EQTG5iLA/kpgS/E45MM=","./src/ui/hub-backdrop.js?v=97":"sha256-zI72P7zQw/Rb/zbaIG+e9VS3XAUMlMUyWIwAiO548cg=","./src/ui/hub-ambient.js?v=97":"sha256-+Ezns80Ayd0C5hQikFU8gaGy5ZeauSw4PD3d8fba8fk=","./src/ui/game-guides.js?v=93":"sha256-37YxOJr8n+RdXOjfZGIUOj+6hd/9rOkHJd/KfUq2FQo=","./src/ui/company-viewport.js?v=90":"sha256-PcmJtdrud+JNLnRBddZj2YylbpvFXIWMK61MT7U9S/w=","./src/ui/settings-features.js?v=95":"sha256-5AWom4dkz2WR0XJWhvCbewFgHo3vLc91B2/am8Bu8WU=","./src/services/danetki.js?v=92":"sha256-Dt4/q18qWQDQoIupHlRmP5qHOG2u3sDlPLZs98kkV44=","./src/data/danetki-cards.js?v=86":"sha256-GfUMURVLdGaLf/rIk8p/Ffkx4Rtyhqe/ks59oGkx7vs=","./src/ui/danetki-view.js?v=98":"sha256-p5ROkNvQ6IiJ5OODBwwPxXgAqAkGZUOYcyEe2KkN3ZM=","./styles-danetki.css?v=97":"sha256-01soCHVuiUtRytI7t/3ONSztnE1Pd5MhUGxAwcRie5Q=","./src/services/restore-draft.js?v=93":"sha256-wTGNF7/S702Thb7r2xBk1YPLLoQ9jyJTCOFvkjs328A=","./src/services/family-policy.js?v=82":"sha256-/L0EQ4aiH+ezmPSwpYz30jxFleCf89wVyr+FuNq5fOs=","./src/services/party-timer.js?v=82":"sha256-2GsBbnW2Z0/RKz65wSNQ5uZ7Icvojxqs7F4jfZLrzKU=","./":"sha256-42zYlCBTdzrrNogydcAw+EMI03M5mCymuJ09YnMcNBU=","./index.html":"sha256-42zYlCBTdzrrNogydcAw+EMI03M5mCymuJ09YnMcNBU=","./privacy.html":"sha256-OnAq2klFmERWUYkYtBVB0+qO03CeUft+gdlFQOFK37o=","./assets/fonts.css?v=82":"sha256-X7VMX0CJgrearKixVNWHmauO5hMVQNt+yaYO072vS50=","./assets/fonts/LICENSE-ibmplexmono.txt":"sha256-fmsoGO29j2oBroBkHMjxalEIDQj7TlMr46C290rbB9o=","./assets/fonts/LICENSE-play.txt":"sha256-bSFs7BZrbhOa2qWZBT3UlyDAU+HyrbSEXePMnDcENE0=","./assets/fonts/LICENSE-pressstart2p.txt":"sha256-cFlgwygaV2XswLWb1O18pZ7tFldIB2vC/D6P2/65RLA=","./assets/fonts/LICENSE-rubik.txt":"sha256-Ryy+fCVEHfY+nHhktD6zwPSz35UMZqdiJObP4eroQ/s=","./assets/fonts/alias-font-1.woff2":"sha256-h4mxHZr8P2hsAj7X/0EffzvIOL4LCTNoXPsngxPPfng=","./assets/fonts/alias-font-2.woff2":"sha256-zsuPC8WLmWqCi8CiPigU5KzsM/D1Ma31ZcAkjiQgYeE=","./assets/fonts/alias-font-3.woff2":"sha256-war8coRD3Ofv4pu0H/mf/fD6Emoo/RHrrYPHcaImDJc=","./assets/fonts/alias-font-4.woff2":"sha256-ZAnqL4OYXalKYrV2uk+qh1PjpRLnmm0HKs3bjkJeW6U=","./assets/fonts/alias-font-5.woff2":"sha256-BZm3JUI/y+rAKqnBCNE+ZQwdUZSWyHBbh0q8GjCyE/o=","./assets/fonts/alias-font-6.woff2":"sha256-qIJLMsIEB/PgWzU//ptgZnD/T+iFdK/L7msC4x6rf8Y=","./assets/fonts/alias-font-7.woff2":"sha256-qq1DIueSJ90TEQbgUE0d7ni1MPBa9SeLvzbbNINY+Ns=","./assets/fonts/alias-font-8.woff2":"sha256-1Tnm58AkDxVlsRVjldkU2TIAssO6MSgJgTu2ym+WV4s=","./assets/fonts/alias-font-9.woff2":"sha256-wqINy5Xsj00ejba9Ad/ttmmRP15pHnuqOYGy2Io7muM=","./assets/fonts/alias-font-10.woff2":"sha256-r+yGmX/a9Urx9ZNY+iweKg8dBBRu2tGOXNFB0DhKdUg=","./assets/fonts/alias-font-11.woff2":"sha256-vbKzOrkW6ee0Ltth+K6l9d2DrXc9buTptVZl2viVTOg=","./assets/fonts/alias-font-12.woff2":"sha256-aRzR2bTAzfMaHc8EJZyG+SyF5p9mIqureWTYHjaJBpE=","./styles.css?v=97":"sha256-mY0bDVCrLtXs7cpmEwJb7H2/zZCLBt0kuipNoKq+eEo=","./appearance.js?v=82":"sha256-n1f7Zj8BiBCN4F1xAC5eRI8hp4yiJrVOxYPcbU0Ek2E=","./entry.js?v=98":"sha256-PRfbLo/8esC06QfiLtRAbgqehor75+/GbOKUdo0Fy/Y=","./startup.js?v=90":"sha256-bmab18anxi3YKDkgFBJ6VCUzJ28G4FKeHcUs9hX+yhA=","./app.js?v=98":"sha256-xdkdc9lBMYlaoVRWCGdjPHBSjhEsKbE+P9MUN5wuoQo=","./game-rules.js?v=82":"sha256-HnPSxE3XS0P+/kuAWETO74lyKMu9MZGYzguF5NrBg5Y=","./play-modes.js?v=82":"sha256-MnGLf8Sypb1GOrrg/uqyNWIIKpjPlvPsoNZQWX5+72A=","./history.js?v=82":"sha256-NO023sTwHOougKkfF6VqYlSqZjsxLCfY0uGX5doexRw=","./review.js?v=82":"sha256-2ICVa2p24RRXY8DUj/jOxhwvNwIzDhU017cNfGfpk1U=","./session.js?v=82":"sha256-Ux2ysWnK5YmxYT+hIIw78ROTD2vUTinSkY1kWPKFMck=","./storage.js?v=93":"sha256-F1CP7Pz6XbtRnVd7vP3uyLpvykJgSQAMyBwUChVRRDI=","./navigation.js?v=97":"sha256-jGAhlFFCzKmWILbeC0GWhRpfQaTyAzs6Fm9jyteED80=","./pwa.js?v=93":"sha256-XkJpePKrbY7TiLLZWJub9hb3hirUIyzxyoK1czN3WyA=","./preferences.js?v=98":"sha256-VlSvHHV5HdtJSso5S7AGHf8ve3HG5pr1dCeF9k0fLrw=","./words.js?v=82":"sha256-IbyTLa9/uoQ+vMJr+0BiP3fnXgSCu5tkNWDwHa7B/0w=","./word-bank.js?v=82":"sha256-PfkknTVIvhN5xIX/SWXZ0+1CWE9Nagz7Ve5n5U1bkGs=","./definitions.js?v=82":"sha256-b6K8DDQfbbznO3mvxMWpnLCsn572KhkpLUBigKKAQUY=","./src/data/tod-prompts.js?v=82":"sha256-0eCv22nox79Xo5+DA8cWG1CMptk+5L4kplUBm+RSUXU=","./src/data/never-prompts.js?v=82":"sha256-uL3fQ0+e0popjDlHwUcie79LZiXZ2jY4kA7XNloNKG4=","./src/engine/game-state.js?v=93":"sha256-7v9xLpMiRyN/iXHWaMWtF+G+PBBPBfMVH49gQrndxvE=","./src/engine/turn-engine.js?v=93":"sha256-L8Qx6inXG9mPjxxqr5vMnupi8nfMWxGT3SJtgzbX7rU=","./src/engine/party-challenges.js?v=82":"sha256-U11El3K6mWF9ujCCKE4YkVic6Eh8AaY3zCw17D6YtB0=","./src/engine/match-stats.js?v=93":"sha256-qdH3s3DL3T7p4Hfmkq2o7g83q7mK4KYfe8uBKW4R58c=","./src/services/app-settings.js?v=98":"sha256-4GzTJKrAIdaiTgYLsJspP7JxmZyarPFnVf0HxpSkIP8=","./src/services/content-provider.js?v=82":"sha256-Pkj6eCZH3gph9py9NBbzZiUcy6kEcQqaAidpJcTi7oA=","./src/services/entitlements.js?v=97":"sha256-JRQfUfB4jVAjGrVvv8t4qq8xVWqWXw4buYg9FXJe/1w=","./src/services/wake-lock.js?v=82":"sha256-a/IiqVDlMw3gjcC6ts6pP/33YFUg7+Syz0aN8vE3TRg=","./src/services/native-bridge.js?v=82":"sha256-CnxlPfh5Znc3DH/poRIhnkEjX0O/pRNy3QdkI2YPkqQ=","./src/services/deck-share.js?v=93":"sha256-tkHQZMK2ykAmxeP0bEbBsSK9JUvSwtn/+BiRUANwBNs=","./src/services/word-pool.js?v=82":"sha256-JsC4yjd/SfoZA25X+Nmo/SK0dXIvsPrIQAIggXTLd9o=","./src/services/card-deck.js?v=93":"sha256-n6U4Ua3NPLHGUchrTs8HmspSmSJL8W58cfqn9/Y5cFI=","./src/services/company-roster.js?v=82":"sha256-CgpUb+Aznqp3RNKc2TtX/wzOBFz5fjfAKATRf3YZVDQ=","./src/services/tod-deck.js?v=93":"sha256-DSGqeWn3kFWKflu1qB+DK10b5/yLIJGv8JzoEOZxSmo=","./src/services/never-deck.js?v=93":"sha256-8XaPtsr62q4NdAEwJCUzfYZFuemuiVZOvUYMfMRxw4E=","./src/services/definitions-loader.js?v=82":"sha256-YkQJVe8f3NJ6X0DbZEwOwxiOooxWk1Guoln31yfS+0w=","./src/services/diagnostics.js?v=82":"sha256-RlKRLbpkm7E+PVKOenjVMND1q1VentSZQop4YusnnjY=","./src/services/action-queue.js?v=82":"sha256-ym/hpwCuEHhv0nLRwwcy9Hk2sBOn6kb25epaLl2mJz4=","./src/services/game-store.js?v=93":"sha256-169e/GN8XCh+CKvO47aTLI1MtJTiLDI66bpCMoEn2t4=","./src/games/registry.js?v=97":"sha256-EKb5ubAtpZAGlxQ/CSCDsivrdKHovVQQOmewwuUXFlU=","./src/controllers/setup-actions.js?v=98":"sha256-S1uuyNMKU4IC/PmRo+Hnapvg+Oilx+o2f+Ojdqqpn0E=","./src/controllers/party-games-controller.js?v=98":"sha256-HXJRtGpA2ucAvD9AL681zbLdQ6PWsBcKKW/YxnxLaJo=","./src/controllers/app-system-actions.js?v=93":"sha256-JKMo78uTR5IC0GXqqp1TfiWOhSXHy2sVJMHHtC+yVOE=","./src/controllers/alias-game-actions.js?v=98":"sha256-23bJC0Nt4ztcCA7+OXxI3ob5alSInK8jGRtyA6BxAwQ=","./src/ui/dom.js?v=98":"sha256-yht+d0oj5Gh+QK3pEb4523xejEcbvTR999G5ssLiMfg=","./src/ui/home-view.js?v=98":"sha256-SECsY1LFreh2UcMllFFLTzwIbXFADGyJi/ifK6XjHVM=","./src/ui/stats-view.js?v=98":"sha256-VzJsDZxe8FapbpbjeH3DAsoDY2hnPYCtNgg2HjhMP94=","./src/ui/words-view.js?v=98":"sha256-Yt8pAN3UF+OcwD1xZ1eQIWzv3VSvsqmv2HtKsVAGQN0=","./src/ui/setup-view.js?v=98":"sha256-pYrpjYXiEazh5Zn2xbi7BfiGYGfQMlKg5N+YuKTEwAo=","./src/ui/game-view.js?v=98":"sha256-NK2sAyLanpUIgnEVq4+lR3bw1gYzY1joM5NISdkahT8=","./src/ui/unify-view.js?v=98":"sha256-IyJiYrb0l9+qdfZQ0dmw1QRnIfKq+zNA8gRbiDhFJXg=","./src/ui/dialogs.js?v=98":"sha256-BYlbqLQSR+p1uwV7qd8k/rXxc8tB4XxtwdVwoz7y+lk=","./src/ui/scroll-preserve.js?v=97":"sha256-uh6GWb4e+5npJaIfqIdubC6w4cjQte7IR5DjLbzHgac=","./src/ui/ambient-canvas.js?v=97":"sha256-0FbMma3nvLHvRDIuqzpODybTEpqeRXBK1vHVQ2qBB6k=","./src/ui/unify-scene.js?v=97":"sha256-qQfNQkk+u6EnCbU6Ei5ZO7riypoZOASZGbhY3dsJ2U0=","./src/ui/motion.js?v=83":"sha256-z8tH5OgBhgg2ACaw0MY/BjDYFh0LUXRAKBrJw/dqack=","./src/ui/deck-controller.js?v=83":"sha256-hfbF7dSwzWhd/uEuW8V7Hy21CIFht9bIIeNVFM01T4k=","./manifest.webmanifest?v=87":"sha256-7YJsk2ob1SF7XJIh4/RGNMM0t0aJdbWzmrTZEGxU/70=","./icon.svg?v=87":"sha256-UIUThX/c96ToFohxxhxBfoXsQV72WFpkbGQ5PP4WsQA=","./icon-192-v87.png":"sha256-8xNJh43Dw1PMzo/wOcEO6sjw7yZWZkjibcfGQCB279M=","./icon-512-v87.png":"sha256-Gt7973zptf64nF7gZfOKATi0P0Oh8b4yElmUNbWOM9Y=","./icon-maskable-v87.png":"sha256-+ctebglxBDUQWYriu1HQfOh6p+SkP04wFJ/b++MqtVQ=","./apple-touch-icon-v87.png":"sha256-+hOFegulG0ofIT6k1e1FH1iqC7TBHBWWr0raT5Dtcjs=","./word-data-notice.txt":"sha256-IvhHAR5fbASFlMijP3b8zS/iREX0vCkluqK975Ezivc=","./assets/extra/assoc-icon.svg":"sha256-5nvSIib8aWuBw/9iWh76x13XGpvNl7pU4P8rGxngAA0=","./assets/extra/assoc.svg":"sha256-bWN6cFem6W/9IySbZ9AARpTkqGiW7IMQM0urZLRF+6o=","./assets/extra/choice-icon.svg":"sha256-Oe2o+L9lHyzgkCBYQ6jzedSwgPOHDx4EBwrBkaNGg+c=","./assets/extra/choice.svg":"sha256-NeX+5MAn1ErfPL6oIGThlGibi8ggTlJ08aEzW8S5hL8=","./assets/extra/croc-icon.svg":"sha256-/xJBeSCagJ3qD6Sm4dPNZ0UAfj9rCjee8/d4oV7BghA=","./assets/extra/croc.svg":"sha256-RdMH879BpXbpItUeIHen9WGt1W1G8e6UGN3HPl2LjTo=","./assets/extra/five-icon.svg":"sha256-pUh+pZa0TZ3o0yHWxQzO96WNqhDtkO/6nnE72vw52g0=","./assets/extra/five.svg":"sha256-u0wlt3xt7B6LAY/JZe28bRLdA7zUiMRODSa1jUimAMM=","./assets/extra/spy-icon.svg":"sha256-rnangPmwmfTONXHg11lEjF2ZnDQxYTz0rkI9sC+VAEc=","./assets/extra/spy.svg":"sha256-vsroTj/St7WyfiL8ypasRTL14Ix2qYfVdQlyo19awXk=","./assets/extra/truths-icon.svg":"sha256-e0+MK7f5P0Ld04hpbVj/0FwotUnvL0U1NUuDK5SzFeE=","./assets/extra/truths.svg":"sha256-wOKxfxI++O21rDeqlsx6d42rBhonuaDYFVpePXGUiDo=","./assets/extra/twenty-icon.svg":"sha256-seha9Sl0i0H9RxI20u5ZwmHcXNMfnG33CI4C04nI21A=","./assets/extra/twenty.svg":"sha256-iYZV/8N1nrJjzmGZ1OtM/Cx+yastqido+IXzTNG4sCU=","./assets/extra/who-icon.svg":"sha256-roZQDwY+kBU62sn9lbDV0oDqUOPbvJv9A0VUF061bxY=","./assets/extra/who.svg":"sha256-CcLlGsbOoME4qBqLuFoQ6UlvHtmFuS8nBgE5JBRtdY0=","./assets/hub-winter/cabin.webp":"sha256-ku77a8dRnavY6HasAsdnBK2JGBRJvncDgnYs4TNICs4=","./assets/hub-winter/cafe.webp":"sha256-9uS5fPlGpw40DTeZIDN4XJ07utgUXL2DvlNtFN0MfsM=","./assets/hub-winter/campfire.webp":"sha256-rmJtTMd0NZ1TWP3C81P1w3E5fdwX4hH7KXREzErlWGk=","./assets/hub-winter/veranda.webp":"sha256-HaYT+oGuwmPBnt5NwbMXc8674pMJP+yobC3m8aXvoek=","./assets/hub-winter/winterVillage.webp":"sha256-1kRuq0yeNh3I9MppJVBkiNV4vveA2HmeoUidB0nud/Y=","./src/data/extra/assoc.js?v=97":"sha256-OdCN16JPWoRsz+G1PVCIuNH7ddSiR7qJS4aw4uPK0uM=","./src/data/extra/choice.js?v=97":"sha256-DT7MveU7W9rAEFGLMDzOWvBPFzGTTd7j+N24GIwY/qM=","./src/data/extra/croc.js?v=97":"sha256-spOeJvFmTfy/GQvebHQbkTNjnJDKo+9fBsTHj+WHE1M=","./src/data/extra/five.js?v=97":"sha256-4FkGb7KkFAHph85oSYwlBS/6lUL8EWRGbKHkup48snQ=","./src/data/extra/spy.js?v=97":"sha256-QkrVQVvQXgOpxJWblr9RiAUgLCHT2iSPxNmRrYhmA7k=","./src/data/extra/twenty.js?v=97":"sha256-dKah6hzu1AGnWGxHhqnWjn9D5HB7/SYTezQdB0rdeiM=","./src/data/extra/who.js?v=97":"sha256-WlV0nPHTGHTZMQOGDEaz6N9zO2O6BetWSMinXXo1YGw=","./src/games/extra/assoc.js?v=98":"sha256-6ppJtxG8peXNIFqoGxG0An+F9a3EGWJXG1W8zw0CuFw=","./src/games/extra/choice.js?v=98":"sha256-7f8VqXZp+FHZkBfAXqIwa4mSwPtC0vFFL0Okv901Aus=","./src/games/extra/croc.js?v=97":"sha256-NN4467bImXuzRLWLlsDgkY7Ww3z/DjGVvUtoUnywZGk=","./src/games/extra/five.js?v=97":"sha256-a2cykYnSyLMNBgSywnkCRn3FVz/Nx1w3jiBFKTqVaH4=","./src/games/extra/meta.js?v=97":"sha256-U6uhvpuXbUDbF2c71oxo34bbDKqUPpUlS+sBzBgwnbY=","./src/games/extra/modules.js?v=98":"sha256-Zs2wkk+EMCeWMYcUYJOtgXdnwbS3FdtXT8HEMhh9vSo=","./src/games/extra/party-a-kit.js?v=97":"sha256-KNqfIIVulMntZrP8S7ymb5U5nJ96AfbWgnhv89IWuH4=","./src/games/extra/runtime.js?v=97":"sha256-qJT7enuYcYCEMBUhGlzWHvdwVbBNandlVPea8mDKk/w=","./src/games/extra/spy.js?v=97":"sha256-gG5zOwCBysjp4JJMwYn/8X4Jy/AWSedL06oFb+0UsGI=","./src/games/extra/truths.js?v=98":"sha256-AmT+265+PPYxs9sYGSgJFZDnqwsufZJkkKVMse6Eq8U=","./src/games/extra/twenty.js?v=98":"sha256-yjsEtNK8COCWwMvbrvkCS7Bq46xCOzDZnH5t6lLf+3E=","./src/games/extra/who.js?v=97":"sha256-gWQwulo6L/yNXmpP0tA/BJ0DXG1UngzXREx/6IurGHw=","./src/services/season.js?v=97":"sha256-a4J3Oywa8KAO6fSldj8WWHha0fsML4s1n+K64yJ5bT0=","./src/ui/extra-view.js?v=98":"sha256-mkXkko5bg7GhMZx+ld1+oCUFLlCl+ViJE3gtIOxnE5s=","./src/ui/extra-world.js?v=97":"sha256-U1ZqzdjWpomZVX68M0EZRWSQs1BO7TDoNb6HoXFrE18=","./src/ui/snow-field.js?v=97":"sha256-g5t36wT+cXa/zH/AnG/wDgsa3qrndJ/edclEhmdISRg=","./styles-extra.css?v=97":"sha256-G178u2Gs8nb7sbY6ejcJTD05srTV9RP+vJTkrKeVzk4=","./assets/extra/routes/assoc-base.svg":"sha256-bouuWWmcKPzgH+MR6L0RV17WB+wzNk57kbLqpAf4Htg=","./assets/extra/routes/assoc-far.svg":"sha256-DXSwAiCpoT0Ct1z45/3/1C+ly2Jq8n0jhUxm6FWQu/o=","./assets/extra/routes/assoc-mid.svg":"sha256-jvX4b3Ojd17LiOzYZa69mTR6hElrbTS27HRJuAK9YTY=","./assets/extra/routes/assoc-near.svg":"sha256-2t4/R1VIivit6ie57MiFMDFGxsFKHjNpM5mB6fMN824=","./assets/extra/routes/choice-base.svg":"sha256-tET+H4DT1pGhog8n0NeIxbMg3tE9rd7Y39QTDoKGrJY=","./assets/extra/routes/choice-far.svg":"sha256-OS8RG+ZMBDeT2OXDzlsFqLabdizJRlkDj9dMe801JNc=","./assets/extra/routes/choice-mid.svg":"sha256-K8PZL87yrXCI9Tx4iAEG3Bq84GHLceAeGgT8f89d5BQ=","./assets/extra/routes/choice-near.svg":"sha256-GHBYBp/eTRkgwf59/aLiU6h1MOL3pdapRG3lI5vVx0g=","./assets/extra/routes/croc-base.svg":"sha256-TopG6plIq5F9AobTXlyCdIa6NP1bpMDQykGyOqOtRFM=","./assets/extra/routes/croc-far.svg":"sha256-OJQCqDVO007ks6W2e/Afhn9PXgIujsDC4JaDJhij0yw=","./assets/extra/routes/croc-mid.svg":"sha256-rMKE30ogTgSbWH3qQCFM5loN/+V4x+l5frhRQMSJ49k=","./assets/extra/routes/croc-near.svg":"sha256-9zIjDL0HerDcLHbcqdPSrchyn/KsrTbys07z6rGRVng=","./assets/extra/routes/five-base.svg":"sha256-VhGNnrsV5qsgw0PJkzIvPYJhJP3zWyB527MyX1ST/Vo=","./assets/extra/routes/five-far.svg":"sha256-YQDPzoWxDJJDX49GVUAb25Lga5zIh8Cd2DS297/nFqE=","./assets/extra/routes/five-mid.svg":"sha256-DjkBrn9ZypMFj8F0NYIHwED1B+4mIX+U6eR5BpHynw4=","./assets/extra/routes/five-near.svg":"sha256-fXmiRhQiKFvdr6gthZ8sjKpJFiKGd+HsyPcLCvNfD5c=","./assets/extra/routes/spy-base.svg":"sha256-TtNTiiyw7fj1Wod7sW5tDPCUzAGM6waw6G4cp4vJUm0=","./assets/extra/routes/spy-far.svg":"sha256-73G2b3VLctlmWSTxRRYONAh6W9sHoOHDajPx6Oy4Fng=","./assets/extra/routes/spy-mid.svg":"sha256-+YTbT1C6bn9Ed5nVRukRAWJHe/e0Tqi5q7L14VJuWJs=","./assets/extra/routes/spy-near.svg":"sha256-HB/y8IKqV6xMizY1GMo19+jPtYoIc0buj7SodyGomk4=","./assets/extra/routes/truths-base.svg":"sha256-ZqMWbTIho6miFfLKg6LnhYzgXcO8NcmZYCot9fA46cg=","./assets/extra/routes/truths-far.svg":"sha256-5+MIRjwwCgE7cTv/9mtbQ3ZjswYQhdX+ddOZ/1hq9M0=","./assets/extra/routes/truths-mid.svg":"sha256-MPhrZYDihoxm8pmAzZwH7o4SojYQKm48qxf2r3tCesM=","./assets/extra/routes/truths-near.svg":"sha256-lS9YYUPXHPplCDzBiCvD4ka7bwIY9fBNIN/34RkJ0ic=","./assets/extra/routes/twenty-base.svg":"sha256-G0fGnXy3So4TRZ+7a7MPE6O2umEZ5gNs1fLeVEa9lAQ=","./assets/extra/routes/twenty-far.svg":"sha256-oCmEpYAaNEYsMX17kLcJzvmgAcAHNHLOcA1NTWi1knQ=","./assets/extra/routes/twenty-mid.svg":"sha256-QWlYbrcAKCNsFhDqol6UyvrUg8rNEfnTgVqkMA7QCjU=","./assets/extra/routes/twenty-near.svg":"sha256-Z9kSVJHzDyqhAS6+EnQkXNauFCDDiGKTb7Y1NkBz+bQ=","./assets/extra/routes/who-base.svg":"sha256-BA0hgKAKoXqCKncLlT58XJxs7ta8T4xVcFp9v1mhrew=","./assets/extra/routes/who-far.svg":"sha256-vob0wAwBPcy3Fsvwu6WwvJhtHSKmWjvygMq8vWezLJQ=","./assets/extra/routes/who-mid.svg":"sha256-Pru5slnt+wSZ6OZbbmIWO8J2LHrCiKR1cuGZu3GRK/Y=","./assets/extra/routes/who-near.svg":"sha256-L6KixxCmaDZ1Gg+elAKCj9MvTQI8sLT+2lnSwRkQkLA=","./assets/extra/scene-anchors.json":"sha256-6w67bs3nJxVv5Du5GT2cW1bp5xT4AResEnlsDLjffqY=","./assets/extra/scene-snow-zones.json":"sha256-yJ74xRiLta4mlD/TqKVf5ERZwZAbmNNLZGTACszsbBY=","./assets/extra/routes/route-layers.json":"sha256-zSFhif2IuzpG7ovRkCS3JTHs1YyQrYm24RMJ9/NdojU=","./assets/danetki-office-route-winter.svg":"sha256-FwSs2pfQW/oT27+xVULlspH1X4BPM7j8g9AvuQtoY4w="}; // generated by scripts/pin-offline.mjs
// Frozen manifests for the two real predecessor builds that did not install a self-describing cache.
const SHIPPED_PREDECESSORS = {"62":{"./src/services/party-timer.js?v=62":"sha256-Y4UGK1f7hbiEvvQkXxeLAI25AODO2lgq68Jac2UpeVI=","./":"sha256-KiLnN5GGAgd9BptgqUIMzagGdupiwDbWpJk+g/J0W8o=","./index.html":"sha256-KiLnN5GGAgd9BptgqUIMzagGdupiwDbWpJk+g/J0W8o=","./privacy.html":"sha256-NvO1Fo3dc2tY53Ad333LeICsBN1p645COHenvmmBGnk=","./assets/fonts.css?v=30":"sha256-X7VMX0CJgrearKixVNWHmauO5hMVQNt+yaYO072vS50=","./assets/fonts/alias-font-1.woff2":"sha256-h4mxHZr8P2hsAj7X/0EffzvIOL4LCTNoXPsngxPPfng=","./assets/fonts/alias-font-2.woff2":"sha256-zsuPC8WLmWqCi8CiPigU5KzsM/D1Ma31ZcAkjiQgYeE=","./assets/fonts/alias-font-3.woff2":"sha256-war8coRD3Ofv4pu0H/mf/fD6Emoo/RHrrYPHcaImDJc=","./assets/fonts/alias-font-4.woff2":"sha256-ZAnqL4OYXalKYrV2uk+qh1PjpRLnmm0HKs3bjkJeW6U=","./assets/fonts/alias-font-5.woff2":"sha256-BZm3JUI/y+rAKqnBCNE+ZQwdUZSWyHBbh0q8GjCyE/o=","./assets/fonts/alias-font-6.woff2":"sha256-qIJLMsIEB/PgWzU//ptgZnD/T+iFdK/L7msC4x6rf8Y=","./assets/fonts/alias-font-7.woff2":"sha256-qq1DIueSJ90TEQbgUE0d7ni1MPBa9SeLvzbbNINY+Ns=","./assets/fonts/alias-font-8.woff2":"sha256-1Tnm58AkDxVlsRVjldkU2TIAssO6MSgJgTu2ym+WV4s=","./assets/fonts/alias-font-9.woff2":"sha256-wqINy5Xsj00ejba9Ad/ttmmRP15pHnuqOYGy2Io7muM=","./assets/fonts/alias-font-10.woff2":"sha256-r+yGmX/a9Urx9ZNY+iweKg8dBBRu2tGOXNFB0DhKdUg=","./assets/fonts/alias-font-11.woff2":"sha256-vbKzOrkW6ee0Ltth+K6l9d2DrXc9buTptVZl2viVTOg=","./assets/fonts/alias-font-12.woff2":"sha256-aRzR2bTAzfMaHc8EJZyG+SyF5p9mIqureWTYHjaJBpE=","./styles.css?v=62":"sha256-wLlV/pbC2GOcLEbukdH4qns2VnVWfB6ir9giY43j+/c=","./appearance.js?v=30":"sha256-n1f7Zj8BiBCN4F1xAC5eRI8hp4yiJrVOxYPcbU0Ek2E=","./entry.js?v=62":"sha256-9tUCrsaBNfylekGblh849hXmEJPZcXOdmEav2dgdCS8=","./app.js?v=62":"sha256-0DWMvVY6q2e39VKFOvvdEZJrxEWVmKT4YDyX593uO9M=","./game-rules.js?v=62":"sha256-bhZwEXlBAv7a2w6oDoQD0XuV/ed7h6ALhJmUc1Hft4M=","./play-modes.js?v=43":"sha256-MnGLf8Sypb1GOrrg/uqyNWIIKpjPlvPsoNZQWX5+72A=","./history.js?v=41":"sha256-qqvzo+Y7mcuq2/XmQCclCwdZnDmfPQNpSqRXBKQyiSY=","./review.js?v=41":"sha256-2ICVa2p24RRXY8DUj/jOxhwvNwIzDhU017cNfGfpk1U=","./session.js?v=43":"sha256-Ux2ysWnK5YmxYT+hIIw78ROTD2vUTinSkY1kWPKFMck=","./storage.js?v=62":"sha256-9/hVlA56jDrMP1grbUjhwJT1jY8Kplp9NXz1XQhX7lE=","./navigation.js?v=46":"sha256-aWjl7XXzapyZwmz/qqtskK9U5JumgXuuiiK3KobYN50=","./pwa.js?v=62":"sha256-vIBsYUsg7SFkP3nrhARvT5i4JecO5Wh6g0HrjVsd3Ec=","./preferences.js?v=62":"sha256-c+3Fa3BsoAJrPtDEiVZA1KaRKgieX2k+kB3n2r8VUqM=","./words.js?v=41":"sha256-pYcs0Mz0Ap/04v/TBoWXHpvaXrXaB6RjpRslC+j8Kjw=","./word-bank.js?v=41":"sha256-PfkknTVIvhN5xIX/SWXZ0+1CWE9Nagz7Ve5n5U1bkGs=","./definitions.js?v=41":"sha256-b6K8DDQfbbznO3mvxMWpnLCsn572KhkpLUBigKKAQUY=","./src/data/tod-prompts.js?v=57":"sha256-0eCv22nox79Xo5+DA8cWG1CMptk+5L4kplUBm+RSUXU=","./src/data/never-prompts.js?v=46":"sha256-uL3fQ0+e0popjDlHwUcie79LZiXZ2jY4kA7XNloNKG4=","./src/engine/game-state.js?v=62":"sha256-m9UJVPCUHLbkPzirbXYYju/PptT9Ku4dSWC2ZOlTIdg=","./src/engine/turn-engine.js?v=62":"sha256-IjDlGbi00bJzCX7y0UFtzKMdLVxqQ+KDoO/lvFqcdYQ=","./src/engine/party-challenges.js?v=41":"sha256-iBcXh16V7+DRUgXCQZ29NYHjp0XTFl42azbeWjsCmwY=","./src/engine/match-stats.js?v=62":"sha256-pyh9Ys5kKO/HzoaAoBUA3adlju/oPHX0M0UkMEAdKco=","./src/services/app-settings.js?v=62":"sha256-kt+pUo7UFKN6BIy0cRtE9s4/zYSsaz9Ns3PsVXehIRk=","./src/services/content-provider.js?v=59":"sha256-OV0V//1T3H/2/ox8aq5D3YWYVDXI/BnOFtpKLDMb1XQ=","./src/services/entitlements.js?v=47":"sha256-rIbUWA9fSYuir+YxwvtNNH4Vj+1imDkfc0zW9uRKmlI=","./src/services/wake-lock.js?v=47":"sha256-a/IiqVDlMw3gjcC6ts6pP/33YFUg7+Syz0aN8vE3TRg=","./src/services/native-bridge.js?v=49":"sha256-CnxlPfh5Znc3DH/poRIhnkEjX0O/pRNy3QdkI2YPkqQ=","./src/services/deck-share.js?v=47":"sha256-UX0P4obJYUt+0kACQY02o5vLs9EVOeXvp2nFJ0wlLDE=","./src/services/word-pool.js?v=62":"sha256-OpC6+iCAjbQ7Ubi2KUpi38RPYpTLTSadLec8iYImpI0=","./src/services/card-deck.js?v=62":"sha256-vzV58rT6CphFw2TyTfWyxyo0vxQoQaBg8buGVlCqcaY=","./src/services/company-roster.js?v=58":"sha256-NvW4aZ8YqjrswaDNyFAlwomJBA6bO5ErxbMHz1sR5Xg=","./src/services/tod-deck.js?v=62":"sha256-ZGX/501VBFbbBuUiiQUGhZmxqh33mD9ydxbjZK9XJ4c=","./src/services/never-deck.js?v=62":"sha256-6L3KkMJUUgndYVuo9sajj5q70NUibqRWUW1Uqd49S8E=","./src/services/definitions-loader.js?v=51":"sha256-liLWbqVCaxw0RrNYjbLcDLnznGaTJ9vgjhJSiDOKloQ=","./src/services/diagnostics.js?v=41":"sha256-RlKRLbpkm7E+PVKOenjVMND1q1VentSZQop4YusnnjY=","./src/services/action-queue.js?v=41":"sha256-ym/hpwCuEHhv0nLRwwcy9Hk2sBOn6kb25epaLl2mJz4=","./src/services/game-store.js?v=62":"sha256-bE9avlL0TaEB9tEeIFwAeY2VPrLW2Ygqh6fPpQT8utY=","./src/games/registry.js?v=51":"sha256-tGFbfA15fVtXf1zqMmwnc13BgIOV3NsTSSc9E7/qE98=","./src/controllers/setup-actions.js?v=62":"sha256-HtO5K8sioHeHolEns3x1N+BJpwzTNPq6o37Z1nDurrs=","./src/controllers/party-games-controller.js?v=62":"sha256-K0fqXjymPvixx0slYFtDCvgQyRzoNsh/+qsqrd94uZ4=","./src/controllers/app-system-actions.js?v=59":"sha256-tqdX8riOQFTaDLfzABgP2lBbEzGcaRP++FUECs9HnnI=","./src/controllers/alias-game-actions.js?v=62":"sha256-vummxPoINdV2PSIZbZXM5YSQtB1RALQoDEfDR4r9vVo=","./src/ui/dom.js?v=62":"sha256-UMlzJpIAyS6x9oq7wMt5zWI3KxhjUcwtRZCWKs0TYSA=","./src/ui/home-view.js?v=62":"sha256-QPtrjmwwsPHGQQ0bFr58+HWAsYFN+GFRt6SOwBIlXnA=","./src/ui/stats-view.js?v=62":"sha256-vdlCAlq/yBDa9W8SuasdBhZw+xV0bsWHQScwx2Gh1fo=","./src/ui/words-view.js?v=62":"sha256-mlBgQ7dikN/tRbvgurcn2qTYCDXxcHHWoCeY55iZI38=","./src/ui/setup-view.js?v=62":"sha256-TZ5E9WG9AQlUcL0Gy3cFpKPqkhdsECvRs3gczLgd9zc=","./src/ui/game-view.js?v=62":"sha256-B/rodj83YoZ/yzsBKumbi1klGtW/cQasXzfeCZE3zxc=","./src/ui/unify-view.js?v=62":"sha256-D6MJM9PLyxGNAj6yz97xNTzIrHcSQp8Jb7WwkKh8n00=","./src/ui/dialogs.js?v=62":"sha256-g4rbHmNwzvfFWDSEOeQtXmKfLkQHm4jSHHxTJBjOWRs=","./src/ui/scroll-preserve.js?v=38":"sha256-Egc1nU+3NKJ60jm3ly5tXIP7BQUyYLGR/uNkrdW+e28=","./src/ui/ambient-canvas.js?v=62":"sha256-vVec8sqAxJ0Y5zJLRAeFm/1U9BU1obFlC9hCLbUO/zY=","./src/ui/unify-scene.js?v=62":"sha256-GUJ7z72s0Bi6p1mDEV+dqQJzv5Lcv6MI/gyprkI5aj4=","./src/ui/motion.js?v=47":"sha256-9umEG5FL9CNXcA9w6OGgntGJimgqUVhBiqSjytejZk4=","./src/ui/deck-controller.js?v=28":"sha256-AOgAwvIKG1T6paqIS/tPNrnR1UG0H32Gyxt79uMluxA=","./manifest.webmanifest?v=46":"sha256-SWaVmTTJEVVbm31sxxrKdT87/pzdZzcYUyzlaqn22RU=","./icon.svg?v=46":"sha256-GzqGfrxjOSOeRaXsBMYd21o2VMUgitbJeKlUvaFHKKQ=","./icon-192-v46.png":"sha256-uHu9l6oc4yaX5+EJ5gZSCmqDqdq7OJkCHv2KpykgGUM=","./icon-512-v46.png":"sha256-Jw+hXa0Rfsc92JwbTmsbSEFgXAqKA38O2MS+7RB7ZhU=","./icon-maskable-v46.png":"sha256-gYyn392MFt9kQ/BuoeGsoyrAPHQA5QyGcJlOuE3KEog=","./apple-touch-icon-v46.png":"sha256-DQNjBloASjg5GBWkRwLiqhZ9MRdsEol9JapcSABy99A=","./word-data-notice.txt":"sha256-IvhHAR5fbASFlMijP3b8zS/iREX0vCkluqK975Ezivc="},"67":{"./src/services/restore-draft.js?v=67":"sha256-HOQSjaqOCnnUw+mUdm9vscafsxexgE0Y1U5RUQeGhyw=","./src/services/family-policy.js?v=67":"sha256-/L0EQ4aiH+ezmPSwpYz30jxFleCf89wVyr+FuNq5fOs=","./src/services/party-timer.js?v=67":"sha256-Y4UGK1f7hbiEvvQkXxeLAI25AODO2lgq68Jac2UpeVI=","./":"sha256-GhAy5LIjrTeNiHAc/i24nI38bU5nPX1tKJObVdcU9IQ=","./index.html":"sha256-GhAy5LIjrTeNiHAc/i24nI38bU5nPX1tKJObVdcU9IQ=","./privacy.html":"sha256-NvO1Fo3dc2tY53Ad333LeICsBN1p645COHenvmmBGnk=","./assets/fonts.css?v=67":"sha256-X7VMX0CJgrearKixVNWHmauO5hMVQNt+yaYO072vS50=","./assets/fonts/alias-font-1.woff2":"sha256-h4mxHZr8P2hsAj7X/0EffzvIOL4LCTNoXPsngxPPfng=","./assets/fonts/alias-font-2.woff2":"sha256-zsuPC8WLmWqCi8CiPigU5KzsM/D1Ma31ZcAkjiQgYeE=","./assets/fonts/alias-font-3.woff2":"sha256-war8coRD3Ofv4pu0H/mf/fD6Emoo/RHrrYPHcaImDJc=","./assets/fonts/alias-font-4.woff2":"sha256-ZAnqL4OYXalKYrV2uk+qh1PjpRLnmm0HKs3bjkJeW6U=","./assets/fonts/alias-font-5.woff2":"sha256-BZm3JUI/y+rAKqnBCNE+ZQwdUZSWyHBbh0q8GjCyE/o=","./assets/fonts/alias-font-6.woff2":"sha256-qIJLMsIEB/PgWzU//ptgZnD/T+iFdK/L7msC4x6rf8Y=","./assets/fonts/alias-font-7.woff2":"sha256-qq1DIueSJ90TEQbgUE0d7ni1MPBa9SeLvzbbNINY+Ns=","./assets/fonts/alias-font-8.woff2":"sha256-1Tnm58AkDxVlsRVjldkU2TIAssO6MSgJgTu2ym+WV4s=","./assets/fonts/alias-font-9.woff2":"sha256-wqINy5Xsj00ejba9Ad/ttmmRP15pHnuqOYGy2Io7muM=","./assets/fonts/alias-font-10.woff2":"sha256-r+yGmX/a9Urx9ZNY+iweKg8dBBRu2tGOXNFB0DhKdUg=","./assets/fonts/alias-font-11.woff2":"sha256-vbKzOrkW6ee0Ltth+K6l9d2DrXc9buTptVZl2viVTOg=","./assets/fonts/alias-font-12.woff2":"sha256-aRzR2bTAzfMaHc8EJZyG+SyF5p9mIqureWTYHjaJBpE=","./styles.css?v=67":"sha256-2kAYZVBZKwOXPlNCxqG2YJsX+jW8iWmcNmDjXqb2O5o=","./appearance.js?v=67":"sha256-n1f7Zj8BiBCN4F1xAC5eRI8hp4yiJrVOxYPcbU0Ek2E=","./entry.js?v=67":"sha256-CBrqxMPv4HoGLROJqtwdf/gy3PlW0gpnlk+YXjpj3Tk=","./app.js?v=67":"sha256-oYIdfLw7N4AwL1iMMYcx6Ycev/CTwG6klIMfhA6sh/8=","./game-rules.js?v=67":"sha256-Wv7bXuJ2A1bIvrRHJ6pYtcUEF/I1K5cP+jVSX5reRHM=","./play-modes.js?v=67":"sha256-MnGLf8Sypb1GOrrg/uqyNWIIKpjPlvPsoNZQWX5+72A=","./history.js?v=67":"sha256-vRD0brV1VMeXE0FRjo+pHy3A59meJE3NY1jPHeh9WE0=","./review.js?v=67":"sha256-2ICVa2p24RRXY8DUj/jOxhwvNwIzDhU017cNfGfpk1U=","./session.js?v=67":"sha256-Ux2ysWnK5YmxYT+hIIw78ROTD2vUTinSkY1kWPKFMck=","./storage.js?v=67":"sha256-7y2+CHLG39QISqXVA6cB55FWMMrViyXeLXoEhwTf8cw=","./navigation.js?v=67":"sha256-aWjl7XXzapyZwmz/qqtskK9U5JumgXuuiiK3KobYN50=","./pwa.js?v=67":"sha256-K8SGxYzVClpsucd8rwaNQ+/MtFaKSUcBAshfvFArY2o=","./preferences.js?v=67":"sha256-c+3Fa3BsoAJrPtDEiVZA1KaRKgieX2k+kB3n2r8VUqM=","./words.js?v=67":"sha256-ToINORyAC0CbOAisIwdw0DVcCzI4OQbZ1KIT3X5hIKs=","./word-bank.js?v=67":"sha256-PfkknTVIvhN5xIX/SWXZ0+1CWE9Nagz7Ve5n5U1bkGs=","./definitions.js?v=67":"sha256-b6K8DDQfbbznO3mvxMWpnLCsn572KhkpLUBigKKAQUY=","./src/data/tod-prompts.js?v=67":"sha256-0eCv22nox79Xo5+DA8cWG1CMptk+5L4kplUBm+RSUXU=","./src/data/never-prompts.js?v=67":"sha256-uL3fQ0+e0popjDlHwUcie79LZiXZ2jY4kA7XNloNKG4=","./src/engine/game-state.js?v=67":"sha256-Omju9aTzEg/Tmc7ismqYXURYlps0vRQQ9pbdNE2BJu8=","./src/engine/turn-engine.js?v=67":"sha256-6L2kiZoJ3ViJcNBHd/dlZLMTix4l5YYGK7GfKAxR1ME=","./src/engine/party-challenges.js?v=67":"sha256-vBBUlJrcc9ZTcDcx8epzlZy/nPgUX/w0TkNV4+Pt3hY=","./src/engine/match-stats.js?v=67":"sha256-H/YX9kJogmPUNcVt8IpDhJQ1fYwgOtA5CU4bMkMmyM4=","./src/services/app-settings.js?v=67":"sha256-zOKujGuifoeGP4MHx0mEUaLHBIkZQ7Bm0DgPc6naJyM=","./src/services/content-provider.js?v=67":"sha256-Pkj6eCZH3gph9py9NBbzZiUcy6kEcQqaAidpJcTi7oA=","./src/services/entitlements.js?v=67":"sha256-rIbUWA9fSYuir+YxwvtNNH4Vj+1imDkfc0zW9uRKmlI=","./src/services/wake-lock.js?v=67":"sha256-a/IiqVDlMw3gjcC6ts6pP/33YFUg7+Syz0aN8vE3TRg=","./src/services/native-bridge.js?v=67":"sha256-CnxlPfh5Znc3DH/poRIhnkEjX0O/pRNy3QdkI2YPkqQ=","./src/services/deck-share.js?v=67":"sha256-UX0P4obJYUt+0kACQY02o5vLs9EVOeXvp2nFJ0wlLDE=","./src/services/word-pool.js?v=67":"sha256-oAT3l+EULNmvxXYfHWdRe9OVVxtloSASHq5GegZnlxo=","./src/services/card-deck.js?v=67":"sha256-a40IrCYGNGigc60AJ4fHwVEveTtDfN5GAaYUVIBrl18=","./src/services/company-roster.js?v=67":"sha256-NvW4aZ8YqjrswaDNyFAlwomJBA6bO5ErxbMHz1sR5Xg=","./src/services/tod-deck.js?v=67":"sha256-sQ112gypubY6+N+qlHaoJ/sHE82YYS/lgIq3Ix009t8=","./src/services/never-deck.js?v=67":"sha256-sGIeyuhg4lTLLAvXxvgZ45XDEVDYR+T69WJEJ3cihzY=","./src/services/definitions-loader.js?v=67":"sha256-S6LhokYkWd1VJpRtYm/NrXQQ9YOPL1AM1eJ7J+2m2o4=","./src/services/diagnostics.js?v=67":"sha256-RlKRLbpkm7E+PVKOenjVMND1q1VentSZQop4YusnnjY=","./src/services/action-queue.js?v=67":"sha256-ym/hpwCuEHhv0nLRwwcy9Hk2sBOn6kb25epaLl2mJz4=","./src/services/game-store.js?v=67":"sha256-GwBDbjNMAV7VKodH0a5c4GIkOQIaGN2+3wU1XSCKCEA=","./src/games/registry.js?v=67":"sha256-tGFbfA15fVtXf1zqMmwnc13BgIOV3NsTSSc9E7/qE98=","./src/controllers/setup-actions.js?v=67":"sha256-CwpDYZhhVPOHFeTJfCVxt1MoJuw9ShGyJKCBxefySLE=","./src/controllers/party-games-controller.js?v=67":"sha256-kqD/Q9DsZtehVOVUuakFrd9qn1iWoMPphVFE08ok4AQ=","./src/controllers/app-system-actions.js?v=67":"sha256-nf6508EYhW4r5Sy7MDJnVM0uAL5iXApJNZdYazANxo4=","./src/controllers/alias-game-actions.js?v=67":"sha256-T+Q1gsT8lCuDsNIU5moTHNjRfyJWFecWAFgJfRoi03U=","./src/ui/dom.js?v=67":"sha256-/wH9J2qcnF5N8b9kAcL+5HvZElUvCup+lEDsoNgfdH0=","./src/ui/home-view.js?v=67":"sha256-b3BCliYDX6bUGcDyPPDx9J2TcWhyMAu9p2pTXlcUiqE=","./src/ui/stats-view.js?v=67":"sha256-to0Hqt8OlQREEYC+yWfUEAo20svAxhG8ZZUDXDcJQxs=","./src/ui/words-view.js?v=67":"sha256-C+Rwg1DMuGya3ALtheEnxuXO/bFDo+O5r/xHmW0kWBk=","./src/ui/setup-view.js?v=67":"sha256-W8lbksLgnSEPYItQh6P0DabGcKi9ucLQaDZ31xgWaPE=","./src/ui/game-view.js?v=67":"sha256-WXbyzGHILOR2WIuqK1oIKYx4TGMI4nbVXW7j5C1j3Jc=","./src/ui/unify-view.js?v=67":"sha256-JokzcDgc8sPbm8Yl5c+j+/7pdfWQzHieK2wM3t7x6hM=","./src/ui/dialogs.js?v=67":"sha256-DDJ/Qrtd0O+MeZ9zmbCMSorUUH97fCfuUvuldEBoHT8=","./src/ui/scroll-preserve.js?v=67":"sha256-Egc1nU+3NKJ60jm3ly5tXIP7BQUyYLGR/uNkrdW+e28=","./src/ui/ambient-canvas.js?v=67":"sha256-2AYfkkoPg9ajd2GT6nLSefwAyQ5rPW4hngXq8y4wm60=","./src/ui/unify-scene.js?v=67":"sha256-GUJ7z72s0Bi6p1mDEV+dqQJzv5Lcv6MI/gyprkI5aj4=","./src/ui/motion.js?v=67":"sha256-9umEG5FL9CNXcA9w6OGgntGJimgqUVhBiqSjytejZk4=","./src/ui/deck-controller.js?v=67":"sha256-NDU6vX9exGIdXbtQ2OLqR7I/acJS/rZpPwV3Vf3sEq4=","./manifest.webmanifest?v=67":"sha256-FUHE+3pn/aQ4gT0WcTrwjn/3LdCTGBXi0L/qDIsSp5w=","./icon.svg?v=67":"sha256-GzqGfrxjOSOeRaXsBMYd21o2VMUgitbJeKlUvaFHKKQ=","./icon-192-v46.png":"sha256-uHu9l6oc4yaX5+EJ5gZSCmqDqdq7OJkCHv2KpykgGUM=","./icon-512-v46.png":"sha256-Jw+hXa0Rfsc92JwbTmsbSEFgXAqKA38O2MS+7RB7ZhU=","./icon-maskable-v46.png":"sha256-gYyn392MFt9kQ/BuoeGsoyrAPHQA5QyGcJlOuE3KEog=","./apple-touch-icon-v46.png":"sha256-DQNjBloASjg5GBWkRwLiqhZ9MRdsEol9JapcSABy99A=","./word-data-notice.txt":"sha256-IvhHAR5fbASFlMijP3b8zS/iREX0vCkluqK975Ezivc="},"97":{"./assets/menu-music/firefly-stream.ogg":"sha256-kTe0R+dB+0/alNN/HqgUo/u7AJP6OhCjH4QOWJAbG9A=","./assets/menu-music/falling-leaf-path-autumnly-town.ogg":"sha256-Ava/523mMMmI+F5uWfy7myKWrQGR4xK3sss/TxGCBlE=","./assets/menu-music/autumn-valley.ogg":"sha256-LLtSvGg98uuR78j7JGtkqQCtNKvlKx1fvaBFzkFQJvQ=","./assets/menu-music/misty-clearing.ogg":"sha256-WMh5IfSnG1UAqHWcAdNMd56e4cOqRHf5SCIGhAmWY8k=","./assets/menu-music/cozy-fall-shop.ogg":"sha256-GrXY8B4MEnt1etxGyJBBrV1kSW+cyyouI6xa06wBo8M=","./assets/menu-music/scarlet-woods.ogg":"sha256-tJhUTi1rqjMG+IBqiW30M2FvkmZqAULD1cfwnXG8090=","./assets/menu-music/source-manifest.json":"sha256-aHglEaMfXJxtir/IfVqzqgUOTxKBhlhB/xSTtjWwjN8=","./assets/menu-music/LICENSE.txt":"sha256-k+7cD0eLhcdtaYmJjdvF9BDcNJZAWGQLQem0ebpF7Oc=","./src/services/menu-playlist.js?v=93":"sha256-H5Cbe/9uBp+WBTOsz8b1y1vQu4GZKTLH5hATETzU9Yg=","./src/services/menu-music-tracks.js?v=93":"sha256-HXrE4ASH7qEmUPPdLTn0Zc/fjiL7WP2JAEK8gnsCCi8=","./assets/ui-sfx/back.wav":"sha256-MH/ZyW29UE873dc5oq+xIbJtdfkiT4jBxHQkgh6zdU4=","./assets/ui-sfx/cancel.wav":"sha256-UsVYJfpyS+Hy1dmqVx3v9n57fJJUXbK5GjEuGMh8iF8=","./assets/ui-sfx/close.wav":"sha256-W6BBc7AchxprDK1cU6mgYRiFovJbTDC7ZhiboycRrEc=","./assets/ui-sfx/confirm.wav":"sha256-PzZ4yq0PzgFAQwICP6OBJ5y7O8LhRoII4BSfRR5lpeQ=","./assets/ui-sfx/error.wav":"sha256-O94lSrPMJTIj8CAHrAZUid3m+Fk4hRVWJn5VFVpPR2Y=","./assets/ui-sfx/forward.wav":"sha256-uEPFZ0Yh8artrt56eVsOuDhesdHIf3MqObm5XdBjqi8=","./assets/ui-sfx/open.wav":"sha256-BXN5WMjAFZb5vG0H7TtnkDoFhrWLlieb0p81HDwS7Ko=","./assets/ui-sfx/positive.wav":"sha256-+HsYktBY1PQL7LgTjcMv83+g8u1gKr0oB6kuK3QjRwY=","./assets/ui-sfx/select-a.wav":"sha256-bYTvmoVVdaBkcP4mtUMg7zAeGOaHSYGRGTcpXnCUdQI=","./assets/ui-sfx/select-b.wav":"sha256-XECLmNOPzM12XRT6LSpxHvUg3Xnx1AihHtpELqyF54o=","./assets/ui-sfx/switch-off.wav":"sha256-umN2NBNh7Wgdsvr0j0czRRCCC7vmVzB/9Ucn1bB9IUI=","./assets/ui-sfx/switch-on.wav":"sha256-QEV+qA8bBNkXQH2EubTzMuGZDpd7jNMb0eiHk0ixsDM=","./assets/ui-sfx/tap-round.wav":"sha256-kc+214RmGtPGP3OW0Z1CHiKz3pOii2xshYFMe1/pR1k=","./assets/ui-sfx/tap-soft.wav":"sha256-NCAn1R2S3dZ6U+aAlV5oB8Mxq8OiRDR/WqJV+34AuuI=","./assets/ui-sfx/tap-wood.wav":"sha256-yRhppaAwOXQV6rrcK254St5pSgALp1BWhlBQjykFpLY=","./assets/ui-sfx/LICENSE-Kenney.txt":"sha256-zvv367UbAuz0dIsREtXGotBKoOqC6IXnRoC2LqbTpxI=","./assets/ui-sfx/source-manifest.json":"sha256-Ta7ZM+Eze01yaXr6iAOd9twYkIRF9yHCGSgULpRWOJ8=","./src/services/ui-sounds.js?v=93":"sha256-crq5rNSArA2+8EamdEiU6wZLgJmmNJ4i7iCHZSPJuEQ=","./assets/danetki-office-route.svg":"sha256-OX6KUbryqZgERiYDL6O4xuftLfTP7F4l2IUnwmb0gWA=","./assets/hub/hub-01-dom-v2.webp":"sha256-mFKOXoTTmfTtBAhVRTFRG7tKCwrSlzuC+a2Evay8fJQ=","./assets/hub/hub-02-kafe-v2.webp":"sha256-PyDQPMbk/25En60Kx8rhKwbnF/ENAHlzta5+kRmlC4g=","./assets/hub/hub-03-koster-v2.webp":"sha256-W+2mipoOd8YL7oWjn1bsMYh9y5D/Mv6XgFTaACiqK50=","./assets/hub/hub-04-veranda-v2.webp":"sha256-TeQOtFnH4piBWD+mfKY27S5qnVp4NGxJssaH/1fWEDo=","./assets/hub/hub-05-derevnya-v2.webp":"sha256-1kRuq0yeNh3I9MppJVBkiNV4vveA2HmeoUidB0nud/Y=","./src/services/hub-scenery.js?v=87":"sha256-AdoZu9ulOY++zy/V2fEIlPB1EQTG5iLA/kpgS/E45MM=","./src/ui/hub-backdrop.js?v=97":"sha256-zI72P7zQw/Rb/zbaIG+e9VS3XAUMlMUyWIwAiO548cg=","./src/ui/hub-ambient.js?v=97":"sha256-+Ezns80Ayd0C5hQikFU8gaGy5ZeauSw4PD3d8fba8fk=","./src/ui/game-guides.js?v=93":"sha256-37YxOJr8n+RdXOjfZGIUOj+6hd/9rOkHJd/KfUq2FQo=","./src/ui/company-viewport.js?v=90":"sha256-PcmJtdrud+JNLnRBddZj2YylbpvFXIWMK61MT7U9S/w=","./src/ui/settings-features.js?v=95":"sha256-5AWom4dkz2WR0XJWhvCbewFgHo3vLc91B2/am8Bu8WU=","./src/services/danetki.js?v=92":"sha256-Dt4/q18qWQDQoIupHlRmP5qHOG2u3sDlPLZs98kkV44=","./src/data/danetki-cards.js?v=86":"sha256-GfUMURVLdGaLf/rIk8p/Ffkx4Rtyhqe/ks59oGkx7vs=","./src/ui/danetki-view.js?v=97":"sha256-tFKBwmX3bcwFVF+u55/3DpifKjCOY5ylOyjUpEWwZg8=","./styles-danetki.css?v=97":"sha256-01soCHVuiUtRytI7t/3ONSztnE1Pd5MhUGxAwcRie5Q=","./src/services/restore-draft.js?v=93":"sha256-wTGNF7/S702Thb7r2xBk1YPLLoQ9jyJTCOFvkjs328A=","./src/services/family-policy.js?v=82":"sha256-/L0EQ4aiH+ezmPSwpYz30jxFleCf89wVyr+FuNq5fOs=","./src/services/party-timer.js?v=82":"sha256-2GsBbnW2Z0/RKz65wSNQ5uZ7Icvojxqs7F4jfZLrzKU=","./":"sha256-/m5+Pi+3d8Zk5oRNGvl62qz3i8BYMiTRtlkRixGlfxA=","./index.html":"sha256-/m5+Pi+3d8Zk5oRNGvl62qz3i8BYMiTRtlkRixGlfxA=","./privacy.html":"sha256-OnAq2klFmERWUYkYtBVB0+qO03CeUft+gdlFQOFK37o=","./assets/fonts.css?v=82":"sha256-X7VMX0CJgrearKixVNWHmauO5hMVQNt+yaYO072vS50=","./assets/fonts/LICENSE-ibmplexmono.txt":"sha256-fmsoGO29j2oBroBkHMjxalEIDQj7TlMr46C290rbB9o=","./assets/fonts/LICENSE-play.txt":"sha256-bSFs7BZrbhOa2qWZBT3UlyDAU+HyrbSEXePMnDcENE0=","./assets/fonts/LICENSE-pressstart2p.txt":"sha256-cFlgwygaV2XswLWb1O18pZ7tFldIB2vC/D6P2/65RLA=","./assets/fonts/LICENSE-rubik.txt":"sha256-Ryy+fCVEHfY+nHhktD6zwPSz35UMZqdiJObP4eroQ/s=","./assets/fonts/alias-font-1.woff2":"sha256-h4mxHZr8P2hsAj7X/0EffzvIOL4LCTNoXPsngxPPfng=","./assets/fonts/alias-font-2.woff2":"sha256-zsuPC8WLmWqCi8CiPigU5KzsM/D1Ma31ZcAkjiQgYeE=","./assets/fonts/alias-font-3.woff2":"sha256-war8coRD3Ofv4pu0H/mf/fD6Emoo/RHrrYPHcaImDJc=","./assets/fonts/alias-font-4.woff2":"sha256-ZAnqL4OYXalKYrV2uk+qh1PjpRLnmm0HKs3bjkJeW6U=","./assets/fonts/alias-font-5.woff2":"sha256-BZm3JUI/y+rAKqnBCNE+ZQwdUZSWyHBbh0q8GjCyE/o=","./assets/fonts/alias-font-6.woff2":"sha256-qIJLMsIEB/PgWzU//ptgZnD/T+iFdK/L7msC4x6rf8Y=","./assets/fonts/alias-font-7.woff2":"sha256-qq1DIueSJ90TEQbgUE0d7ni1MPBa9SeLvzbbNINY+Ns=","./assets/fonts/alias-font-8.woff2":"sha256-1Tnm58AkDxVlsRVjldkU2TIAssO6MSgJgTu2ym+WV4s=","./assets/fonts/alias-font-9.woff2":"sha256-wqINy5Xsj00ejba9Ad/ttmmRP15pHnuqOYGy2Io7muM=","./assets/fonts/alias-font-10.woff2":"sha256-r+yGmX/a9Urx9ZNY+iweKg8dBBRu2tGOXNFB0DhKdUg=","./assets/fonts/alias-font-11.woff2":"sha256-vbKzOrkW6ee0Ltth+K6l9d2DrXc9buTptVZl2viVTOg=","./assets/fonts/alias-font-12.woff2":"sha256-aRzR2bTAzfMaHc8EJZyG+SyF5p9mIqureWTYHjaJBpE=","./styles.css?v=97":"sha256-AuGyAstUWjvw92T/Pf6evq59WvRZAey7KzZsBr+Quug=","./appearance.js?v=82":"sha256-n1f7Zj8BiBCN4F1xAC5eRI8hp4yiJrVOxYPcbU0Ek2E=","./entry.js?v=97":"sha256-LE40xIQimY22vjKtGwpcbvpALpEyc4gHhfimRULOKgs=","./startup.js?v=90":"sha256-bmab18anxi3YKDkgFBJ6VCUzJ28G4FKeHcUs9hX+yhA=","./app.js?v=97":"sha256-KqFxcSUj9STm2iZFjWyQmYHplOYXQw0nKaUtYGyI3zE=","./game-rules.js?v=82":"sha256-HnPSxE3XS0P+/kuAWETO74lyKMu9MZGYzguF5NrBg5Y=","./play-modes.js?v=82":"sha256-MnGLf8Sypb1GOrrg/uqyNWIIKpjPlvPsoNZQWX5+72A=","./history.js?v=82":"sha256-NO023sTwHOougKkfF6VqYlSqZjsxLCfY0uGX5doexRw=","./review.js?v=82":"sha256-2ICVa2p24RRXY8DUj/jOxhwvNwIzDhU017cNfGfpk1U=","./session.js?v=82":"sha256-Ux2ysWnK5YmxYT+hIIw78ROTD2vUTinSkY1kWPKFMck=","./storage.js?v=93":"sha256-F1CP7Pz6XbtRnVd7vP3uyLpvykJgSQAMyBwUChVRRDI=","./navigation.js?v=97":"sha256-jGAhlFFCzKmWILbeC0GWhRpfQaTyAzs6Fm9jyteED80=","./pwa.js?v=93":"sha256-XkJpePKrbY7TiLLZWJub9hb3hirUIyzxyoK1czN3WyA=","./preferences.js?v=93":"sha256-ugQmnO1vz14zgl5r4B9wNnZf0g0Nq8C03qfsvaf+Ffc=","./words.js?v=82":"sha256-IbyTLa9/uoQ+vMJr+0BiP3fnXgSCu5tkNWDwHa7B/0w=","./word-bank.js?v=82":"sha256-PfkknTVIvhN5xIX/SWXZ0+1CWE9Nagz7Ve5n5U1bkGs=","./definitions.js?v=82":"sha256-b6K8DDQfbbznO3mvxMWpnLCsn572KhkpLUBigKKAQUY=","./src/data/tod-prompts.js?v=82":"sha256-0eCv22nox79Xo5+DA8cWG1CMptk+5L4kplUBm+RSUXU=","./src/data/never-prompts.js?v=82":"sha256-uL3fQ0+e0popjDlHwUcie79LZiXZ2jY4kA7XNloNKG4=","./src/engine/game-state.js?v=93":"sha256-7v9xLpMiRyN/iXHWaMWtF+G+PBBPBfMVH49gQrndxvE=","./src/engine/turn-engine.js?v=93":"sha256-L8Qx6inXG9mPjxxqr5vMnupi8nfMWxGT3SJtgzbX7rU=","./src/engine/party-challenges.js?v=82":"sha256-U11El3K6mWF9ujCCKE4YkVic6Eh8AaY3zCw17D6YtB0=","./src/engine/match-stats.js?v=93":"sha256-qdH3s3DL3T7p4Hfmkq2o7g83q7mK4KYfe8uBKW4R58c=","./src/services/app-settings.js?v=86":"sha256-vg2L/YZQV+na9YiG4BhRCzLxpksRJePkfXu/T3PsH2M=","./src/services/content-provider.js?v=82":"sha256-Pkj6eCZH3gph9py9NBbzZiUcy6kEcQqaAidpJcTi7oA=","./src/services/entitlements.js?v=97":"sha256-JRQfUfB4jVAjGrVvv8t4qq8xVWqWXw4buYg9FXJe/1w=","./src/services/wake-lock.js?v=82":"sha256-a/IiqVDlMw3gjcC6ts6pP/33YFUg7+Syz0aN8vE3TRg=","./src/services/native-bridge.js?v=82":"sha256-CnxlPfh5Znc3DH/poRIhnkEjX0O/pRNy3QdkI2YPkqQ=","./src/services/deck-share.js?v=93":"sha256-tkHQZMK2ykAmxeP0bEbBsSK9JUvSwtn/+BiRUANwBNs=","./src/services/word-pool.js?v=82":"sha256-JsC4yjd/SfoZA25X+Nmo/SK0dXIvsPrIQAIggXTLd9o=","./src/services/card-deck.js?v=93":"sha256-n6U4Ua3NPLHGUchrTs8HmspSmSJL8W58cfqn9/Y5cFI=","./src/services/company-roster.js?v=82":"sha256-CgpUb+Aznqp3RNKc2TtX/wzOBFz5fjfAKATRf3YZVDQ=","./src/services/tod-deck.js?v=93":"sha256-DSGqeWn3kFWKflu1qB+DK10b5/yLIJGv8JzoEOZxSmo=","./src/services/never-deck.js?v=93":"sha256-8XaPtsr62q4NdAEwJCUzfYZFuemuiVZOvUYMfMRxw4E=","./src/services/definitions-loader.js?v=82":"sha256-YkQJVe8f3NJ6X0DbZEwOwxiOooxWk1Guoln31yfS+0w=","./src/services/diagnostics.js?v=82":"sha256-RlKRLbpkm7E+PVKOenjVMND1q1VentSZQop4YusnnjY=","./src/services/action-queue.js?v=82":"sha256-ym/hpwCuEHhv0nLRwwcy9Hk2sBOn6kb25epaLl2mJz4=","./src/services/game-store.js?v=93":"sha256-169e/GN8XCh+CKvO47aTLI1MtJTiLDI66bpCMoEn2t4=","./src/games/registry.js?v=97":"sha256-EKb5ubAtpZAGlxQ/CSCDsivrdKHovVQQOmewwuUXFlU=","./src/controllers/setup-actions.js?v=97":"sha256-BDMHqb0zgZhKntUuHoWUBaPgTOF0aSyuB5e7Sqwon+c=","./src/controllers/party-games-controller.js?v=97":"sha256-D70x80qYlk9CWab95bSzMAqCbCy0VDbNkFjCLQgmVDE=","./src/controllers/app-system-actions.js?v=93":"sha256-JKMo78uTR5IC0GXqqp1TfiWOhSXHy2sVJMHHtC+yVOE=","./src/controllers/alias-game-actions.js?v=97":"sha256-n2WrNmlDA+f8zHJLZtNhgwQyg3Zdh4QtG/QJ7K9Gz+Q=","./src/ui/dom.js?v=93":"sha256-xQj/s+KMYoN1mfFX/YCc3q0lhYL9MrAFNEUqO64QHSk=","./src/ui/home-view.js?v=93":"sha256-zxRTQ6fafb6c7RkAQqdimtjJDpsjP0zgcyrnhDN9new=","./src/ui/stats-view.js?v=93":"sha256-cUQtist9SUR+5vbiZxA7tH766ej9gRbos5qJsNrGUm4=","./src/ui/words-view.js?v=93":"sha256-CsjHXGbXw+PO9mAFHgySJSoqTciH58z/YJNfZs8xzhc=","./src/ui/setup-view.js?v=97":"sha256-ge572Z3mlEIgJ8SQ2bGrpjZ5i0210uyeCpljMBR/McQ=","./src/ui/game-view.js?v=95":"sha256-y0FrGxJfGyMfbWLzj2wKWmSR3aYq580gSW+dZ04cPFo=","./src/ui/unify-view.js?v=97":"sha256-RNo6COfMh4iG9hrY7tvkQvGBaPW6I49ukRXVRLCSEE4=","./src/ui/dialogs.js?v=93":"sha256-DaaaSvGWy2FTx3doPlImHOS/yIgQtlzOBRXBKibb3rs=","./src/ui/scroll-preserve.js?v=97":"sha256-uh6GWb4e+5npJaIfqIdubC6w4cjQte7IR5DjLbzHgac=","./src/ui/ambient-canvas.js?v=97":"sha256-0FbMma3nvLHvRDIuqzpODybTEpqeRXBK1vHVQ2qBB6k=","./src/ui/unify-scene.js?v=97":"sha256-qQfNQkk+u6EnCbU6Ei5ZO7riypoZOASZGbhY3dsJ2U0=","./src/ui/motion.js?v=83":"sha256-z8tH5OgBhgg2ACaw0MY/BjDYFh0LUXRAKBrJw/dqack=","./src/ui/deck-controller.js?v=83":"sha256-hfbF7dSwzWhd/uEuW8V7Hy21CIFht9bIIeNVFM01T4k=","./manifest.webmanifest?v=87":"sha256-7YJsk2ob1SF7XJIh4/RGNMM0t0aJdbWzmrTZEGxU/70=","./icon.svg?v=87":"sha256-UIUThX/c96ToFohxxhxBfoXsQV72WFpkbGQ5PP4WsQA=","./icon-192-v87.png":"sha256-8xNJh43Dw1PMzo/wOcEO6sjw7yZWZkjibcfGQCB279M=","./icon-512-v87.png":"sha256-Gt7973zptf64nF7gZfOKATi0P0Oh8b4yElmUNbWOM9Y=","./icon-maskable-v87.png":"sha256-+ctebglxBDUQWYriu1HQfOh6p+SkP04wFJ/b++MqtVQ=","./apple-touch-icon-v87.png":"sha256-+hOFegulG0ofIT6k1e1FH1iqC7TBHBWWr0raT5Dtcjs=","./word-data-notice.txt":"sha256-IvhHAR5fbASFlMijP3b8zS/iREX0vCkluqK975Ezivc=","./assets/extra/assoc-icon.svg":"sha256-5nvSIib8aWuBw/9iWh76x13XGpvNl7pU4P8rGxngAA0=","./assets/extra/assoc.svg":"sha256-bWN6cFem6W/9IySbZ9AARpTkqGiW7IMQM0urZLRF+6o=","./assets/extra/choice-icon.svg":"sha256-Oe2o+L9lHyzgkCBYQ6jzedSwgPOHDx4EBwrBkaNGg+c=","./assets/extra/choice.svg":"sha256-NeX+5MAn1ErfPL6oIGThlGibi8ggTlJ08aEzW8S5hL8=","./assets/extra/croc-icon.svg":"sha256-/xJBeSCagJ3qD6Sm4dPNZ0UAfj9rCjee8/d4oV7BghA=","./assets/extra/croc.svg":"sha256-RdMH879BpXbpItUeIHen9WGt1W1G8e6UGN3HPl2LjTo=","./assets/extra/five-icon.svg":"sha256-pUh+pZa0TZ3o0yHWxQzO96WNqhDtkO/6nnE72vw52g0=","./assets/extra/five.svg":"sha256-u0wlt3xt7B6LAY/JZe28bRLdA7zUiMRODSa1jUimAMM=","./assets/extra/spy-icon.svg":"sha256-rnangPmwmfTONXHg11lEjF2ZnDQxYTz0rkI9sC+VAEc=","./assets/extra/spy.svg":"sha256-vsroTj/St7WyfiL8ypasRTL14Ix2qYfVdQlyo19awXk=","./assets/extra/truths-icon.svg":"sha256-e0+MK7f5P0Ld04hpbVj/0FwotUnvL0U1NUuDK5SzFeE=","./assets/extra/truths.svg":"sha256-wOKxfxI++O21rDeqlsx6d42rBhonuaDYFVpePXGUiDo=","./assets/extra/twenty-icon.svg":"sha256-seha9Sl0i0H9RxI20u5ZwmHcXNMfnG33CI4C04nI21A=","./assets/extra/twenty.svg":"sha256-iYZV/8N1nrJjzmGZ1OtM/Cx+yastqido+IXzTNG4sCU=","./assets/extra/who-icon.svg":"sha256-roZQDwY+kBU62sn9lbDV0oDqUOPbvJv9A0VUF061bxY=","./assets/extra/who.svg":"sha256-CcLlGsbOoME4qBqLuFoQ6UlvHtmFuS8nBgE5JBRtdY0=","./assets/hub-winter/cabin.webp":"sha256-ku77a8dRnavY6HasAsdnBK2JGBRJvncDgnYs4TNICs4=","./assets/hub-winter/cafe.webp":"sha256-9uS5fPlGpw40DTeZIDN4XJ07utgUXL2DvlNtFN0MfsM=","./assets/hub-winter/campfire.webp":"sha256-rmJtTMd0NZ1TWP3C81P1w3E5fdwX4hH7KXREzErlWGk=","./assets/hub-winter/veranda.webp":"sha256-HaYT+oGuwmPBnt5NwbMXc8674pMJP+yobC3m8aXvoek=","./assets/hub-winter/winterVillage.webp":"sha256-1kRuq0yeNh3I9MppJVBkiNV4vveA2HmeoUidB0nud/Y=","./src/data/extra/assoc.js?v=97":"sha256-OdCN16JPWoRsz+G1PVCIuNH7ddSiR7qJS4aw4uPK0uM=","./src/data/extra/choice.js?v=97":"sha256-DT7MveU7W9rAEFGLMDzOWvBPFzGTTd7j+N24GIwY/qM=","./src/data/extra/croc.js?v=97":"sha256-spOeJvFmTfy/GQvebHQbkTNjnJDKo+9fBsTHj+WHE1M=","./src/data/extra/five.js?v=97":"sha256-4FkGb7KkFAHph85oSYwlBS/6lUL8EWRGbKHkup48snQ=","./src/data/extra/spy.js?v=97":"sha256-QkrVQVvQXgOpxJWblr9RiAUgLCHT2iSPxNmRrYhmA7k=","./src/data/extra/twenty.js?v=97":"sha256-dKah6hzu1AGnWGxHhqnWjn9D5HB7/SYTezQdB0rdeiM=","./src/data/extra/who.js?v=97":"sha256-WlV0nPHTGHTZMQOGDEaz6N9zO2O6BetWSMinXXo1YGw=","./src/games/extra/assoc.js?v=97":"sha256-7vNxiwCKLyZfZL150HLD/M+bmjb8pYzmk9aqty6KuAk=","./src/games/extra/choice.js?v=97":"sha256-yj+Qm/m+VOtEykEC1224VkA3VIt82aXDaG1jLSjlysI=","./src/games/extra/croc.js?v=97":"sha256-NN4467bImXuzRLWLlsDgkY7Ww3z/DjGVvUtoUnywZGk=","./src/games/extra/five.js?v=97":"sha256-a2cykYnSyLMNBgSywnkCRn3FVz/Nx1w3jiBFKTqVaH4=","./src/games/extra/meta.js?v=97":"sha256-U6uhvpuXbUDbF2c71oxo34bbDKqUPpUlS+sBzBgwnbY=","./src/games/extra/modules.js?v=97":"sha256-h+KcBmuCHMm3xtye/eRMVxy2uSpc83FxGhFbjkFs2BQ=","./src/games/extra/party-a-kit.js?v=97":"sha256-KNqfIIVulMntZrP8S7ymb5U5nJ96AfbWgnhv89IWuH4=","./src/games/extra/runtime.js?v=97":"sha256-qJT7enuYcYCEMBUhGlzWHvdwVbBNandlVPea8mDKk/w=","./src/games/extra/spy.js?v=97":"sha256-gG5zOwCBysjp4JJMwYn/8X4Jy/AWSedL06oFb+0UsGI=","./src/games/extra/truths.js?v=97":"sha256-wUu1nn+mDRdXcSXSirS+XU5PazcFDUTPkd03YqZJV18=","./src/games/extra/twenty.js?v=97":"sha256-syZLIjgX7h0fsZdlyW0m3h2X9+qVUx0Jwi9A7TH1Umw=","./src/games/extra/who.js?v=97":"sha256-gWQwulo6L/yNXmpP0tA/BJ0DXG1UngzXREx/6IurGHw=","./src/services/season.js?v=97":"sha256-a4J3Oywa8KAO6fSldj8WWHha0fsML4s1n+K64yJ5bT0=","./src/ui/extra-view.js?v=97":"sha256-Z+PHBANsuHZ+W7eDsQSnHBobskonhpnVn/vjaFYP2qI=","./src/ui/extra-world.js?v=97":"sha256-U1ZqzdjWpomZVX68M0EZRWSQs1BO7TDoNb6HoXFrE18=","./src/ui/snow-field.js?v=97":"sha256-g5t36wT+cXa/zH/AnG/wDgsa3qrndJ/edclEhmdISRg=","./styles-extra.css?v=97":"sha256-G178u2Gs8nb7sbY6ejcJTD05srTV9RP+vJTkrKeVzk4=","./assets/extra/routes/assoc-base.svg":"sha256-bouuWWmcKPzgH+MR6L0RV17WB+wzNk57kbLqpAf4Htg=","./assets/extra/routes/assoc-far.svg":"sha256-DXSwAiCpoT0Ct1z45/3/1C+ly2Jq8n0jhUxm6FWQu/o=","./assets/extra/routes/assoc-mid.svg":"sha256-jvX4b3Ojd17LiOzYZa69mTR6hElrbTS27HRJuAK9YTY=","./assets/extra/routes/assoc-near.svg":"sha256-2t4/R1VIivit6ie57MiFMDFGxsFKHjNpM5mB6fMN824=","./assets/extra/routes/choice-base.svg":"sha256-tET+H4DT1pGhog8n0NeIxbMg3tE9rd7Y39QTDoKGrJY=","./assets/extra/routes/choice-far.svg":"sha256-OS8RG+ZMBDeT2OXDzlsFqLabdizJRlkDj9dMe801JNc=","./assets/extra/routes/choice-mid.svg":"sha256-K8PZL87yrXCI9Tx4iAEG3Bq84GHLceAeGgT8f89d5BQ=","./assets/extra/routes/choice-near.svg":"sha256-GHBYBp/eTRkgwf59/aLiU6h1MOL3pdapRG3lI5vVx0g=","./assets/extra/routes/croc-base.svg":"sha256-TopG6plIq5F9AobTXlyCdIa6NP1bpMDQykGyOqOtRFM=","./assets/extra/routes/croc-far.svg":"sha256-OJQCqDVO007ks6W2e/Afhn9PXgIujsDC4JaDJhij0yw=","./assets/extra/routes/croc-mid.svg":"sha256-rMKE30ogTgSbWH3qQCFM5loN/+V4x+l5frhRQMSJ49k=","./assets/extra/routes/croc-near.svg":"sha256-9zIjDL0HerDcLHbcqdPSrchyn/KsrTbys07z6rGRVng=","./assets/extra/routes/five-base.svg":"sha256-VhGNnrsV5qsgw0PJkzIvPYJhJP3zWyB527MyX1ST/Vo=","./assets/extra/routes/five-far.svg":"sha256-YQDPzoWxDJJDX49GVUAb25Lga5zIh8Cd2DS297/nFqE=","./assets/extra/routes/five-mid.svg":"sha256-DjkBrn9ZypMFj8F0NYIHwED1B+4mIX+U6eR5BpHynw4=","./assets/extra/routes/five-near.svg":"sha256-fXmiRhQiKFvdr6gthZ8sjKpJFiKGd+HsyPcLCvNfD5c=","./assets/extra/routes/spy-base.svg":"sha256-TtNTiiyw7fj1Wod7sW5tDPCUzAGM6waw6G4cp4vJUm0=","./assets/extra/routes/spy-far.svg":"sha256-73G2b3VLctlmWSTxRRYONAh6W9sHoOHDajPx6Oy4Fng=","./assets/extra/routes/spy-mid.svg":"sha256-+YTbT1C6bn9Ed5nVRukRAWJHe/e0Tqi5q7L14VJuWJs=","./assets/extra/routes/spy-near.svg":"sha256-HB/y8IKqV6xMizY1GMo19+jPtYoIc0buj7SodyGomk4=","./assets/extra/routes/truths-base.svg":"sha256-ZqMWbTIho6miFfLKg6LnhYzgXcO8NcmZYCot9fA46cg=","./assets/extra/routes/truths-far.svg":"sha256-5+MIRjwwCgE7cTv/9mtbQ3ZjswYQhdX+ddOZ/1hq9M0=","./assets/extra/routes/truths-mid.svg":"sha256-MPhrZYDihoxm8pmAzZwH7o4SojYQKm48qxf2r3tCesM=","./assets/extra/routes/truths-near.svg":"sha256-lS9YYUPXHPplCDzBiCvD4ka7bwIY9fBNIN/34RkJ0ic=","./assets/extra/routes/twenty-base.svg":"sha256-G0fGnXy3So4TRZ+7a7MPE6O2umEZ5gNs1fLeVEa9lAQ=","./assets/extra/routes/twenty-far.svg":"sha256-oCmEpYAaNEYsMX17kLcJzvmgAcAHNHLOcA1NTWi1knQ=","./assets/extra/routes/twenty-mid.svg":"sha256-QWlYbrcAKCNsFhDqol6UyvrUg8rNEfnTgVqkMA7QCjU=","./assets/extra/routes/twenty-near.svg":"sha256-Z9kSVJHzDyqhAS6+EnQkXNauFCDDiGKTb7Y1NkBz+bQ=","./assets/extra/routes/who-base.svg":"sha256-BA0hgKAKoXqCKncLlT58XJxs7ta8T4xVcFp9v1mhrew=","./assets/extra/routes/who-far.svg":"sha256-vob0wAwBPcy3Fsvwu6WwvJhtHSKmWjvygMq8vWezLJQ=","./assets/extra/routes/who-mid.svg":"sha256-Pru5slnt+wSZ6OZbbmIWO8J2LHrCiKR1cuGZu3GRK/Y=","./assets/extra/routes/who-near.svg":"sha256-L6KixxCmaDZ1Gg+elAKCj9MvTQI8sLT+2lnSwRkQkLA=","./assets/extra/scene-anchors.json":"sha256-6w67bs3nJxVv5Du5GT2cW1bp5xT4AResEnlsDLjffqY=","./assets/extra/scene-snow-zones.json":"sha256-yJ74xRiLta4mlD/TqKVf5ERZwZAbmNNLZGTACszsbBY=","./assets/extra/routes/route-layers.json":"sha256-zSFhif2IuzpG7ovRkCS3JTHs1YyQrYm24RMJ9/NdojU=","./assets/danetki-office-route-winter.svg":"sha256-FwSs2pfQW/oT27+xVULlspH1X4BPM7j8g9AvuQtoY4w="}};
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
      if(!chosen)return new Response('<!doctype html><html lang="ru"><meta charset="utf-8"><title>Игролампа офлайн</title><h1>Не удалось открыть «Игролампу» офлайн</h1><p>Полной сохранённой версии нет. Подключитесь к сети, чтобы загрузить приложение. Данные игры не удалены.</p></html>',{status:503,headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store'}});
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
    const cached=await kit.cache.match(u.href);
    if(!cached)return Response.error();
    // Only the pinned local audio graph can request ranges. Cache Storage
    // contains complete verified files; never fetch a missing range remotely.
    if(u.pathname.includes('/assets/menu-music/')&&req.headers.has('Range')){
      const bytes=await cached.arrayBuffer(),total=bytes.byteLength;
      const range=/^bytes=(\d*)-(\d*)$/.exec(req.headers.get('Range')||'');
      let start=0,end=total-1;
      if(range&&range[1]){start=Number(range[1]);if(range[2])end=Math.min(end,Number(range[2]));}
      else if(range&&range[2])start=Math.max(0,total-Number(range[2]));
      else return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+total}});
      if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>=total||start>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+total}});
      return new Response(bytes.slice(start,end+1),{status:206,headers:{'Content-Type':cached.headers.get('Content-Type')||'audio/ogg','Accept-Ranges':'bytes','Content-Range':`bytes ${start}-${end}/${total}`,'Content-Length':String(end-start+1)}});
    }
    return cached;
  })());
});
