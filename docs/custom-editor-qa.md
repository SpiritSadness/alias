# Custom card editor regression

Scope: Truth or Dare and Never Have I Ever, based on the installed 1.7 tree `51090d86ae75904d99fd4cc10322e1b595d6c36d`. Game content, navigation and scene movement unchanged.

## Reproduced on 1.7

With Chromium mobile viewport 393×330, opening the Never editor and tapping `+` detached both the dialog and its input, focused the add button and then a new input. The open dialog was recreated for add/delete/share/import/type selection; delete erased a pending draft. The general toast behind the native top-layer modal was not a dependable visible status. Manual duplicate insertion was not prevented, unlike import. Enter had no IME composition guard.

## Changes

* Keep the live top-layer dialog, main draft, code field, caret and unchanged card row DOM; patch only the edited deck state. Return focus to the game setup opener on close. A deliberate field tap opens typing; editor tools keep a currently focused input, and Escape follows normal explicit overlay close. Only a genuinely consumed input is cleared; invalid data or failed storage writes retain the draft.
* Dialog height and bottom rail are stable during editing, bounded by the current visual viewport and safe-area margins. It has one scrollable content region; `Закрыть` and a visible status area stay outside. Long cards wrap without horizontal overflow. Compact opening height depends on the initial deck size, not subsequent adds.
* Manual duplicates in the same category/kind are acknowledged without a second stored row; the ambiguous-write retry preserves the prior exact operation identity and confirms one addition. Existing import format and family filtering stay unchanged.
* Clipboard denial exposes a real selectable read-only code; malformed/wrong-game imports and write failures preserve editable input. The status has one visible live region, not a notification hidden behind the dialog.

## Verification

`npm test` (164 tests). `npm run test:custom-editor` (320×568 and 393×873 × both games): actual game entry, no auto-focus, simulated visual-only keyboard resize/offset and real layout resize, stable dialog/footer and node identity, touch add/delete, repeat/empty/140-character/duplicate checks, IME composition/repeat guard and regular Enter, draft/caret retained, export fallback, malformed/wrong-game/duplicate imports, persistence/reload, Escape and return focus. `npm run test:data` includes storage quota, silent ignore, lost readback, retries and cross-tab races; `npm run test:family` and `npm run test:roster` verify existing filters and draft retention across foreign roster edits.

Browser tests do not represent a real Android keyboard/Capacitor WebView, physical status/navigation bar, or audible device behavior. A later on-device acceptance is required.
