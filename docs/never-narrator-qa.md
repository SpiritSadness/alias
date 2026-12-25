# Never Have I Ever: voluntary storyteller selection

Release 1.7 defect: `never-pick-victim` randomly selected any company seat except the prior storyteller, without consulting the number of raised hands. Thus a player who had not done the current activity could be selected.

## Approved behavior

* Continue counting raised hands with the existing +/- controls. Ordinary next-card play is unchanged. With 0 raised hands, only the optional `Кто расскажет?` action is disabled.
* If the exact count equals the explicitly recorded company size, choose directly from those seats (avoid the previous storyteller if an alternative exists). For partial counts, or a count larger than the recorded roster, open the optional selection window. Mark only people who did it and are willing to share. Select any nonempty subset up to the number of raised hands; nobody is obliged to tell a story. A single mark always selects that person. Cancel or Back closes without choosing.
* The picker uses stable seat IDs, numbered/color tiles and display names. It is not keyed by names or random count. Existing blank names and duplicate names remain distinct. The internal list scrolls if necessary; cancel/choose stay visible, and selection/highlighting do not rebuild the dialog.
* Marks are in-memory only, scoped to the current card/turn, exact count, roster and mounted modal. They are cleared after cancel/close/choose, on question/count/roster change or exit. No identity marks enter rendering state, checkpoint, stats, storage, history, or network payload. Existing main storyteller output uses one in-memory selected seat ID until reset. Changing the roster invalidates both the chosen person and count, so a stale count cannot be interpreted as everyone. The existing aggregate counter still supports up to ten hands, even if a real company is larger than its recorded list; surplus aggregate count is never an automatic all-seats choice.

## Verification

`npm run test:never-narrator` runs real Chromium game-entry journeys on 320×568 and 393×873 at DPR2 with 2, 3 and 10 synthetic seats. Checks 0, 1, partial and all, deterministic forced random selection from marked IDs only, two equal names and a blank name, real tap focus, cancel, Escape, unchanged card and count, stable modal/footer dimensions, short 320×390 internal list scroll, next card, changed count, other-window roster changes, reload, back to setup and ordinary progression. LocalStorage, SessionStorage, IndexedDB game/seen/history are compared before/after marks and selection; ordinary asynchronously written UI checkpoint is validated against its preexisting allowed alias-draft fields. No external calls. Synthetic screenshot evidence can be saved using `NEVER_NARRATOR_EVIDENCE=/path`.

Existing tests `npm test` and `npm run test:roster` update the old unconditional narrator expectation: all recorded seats now explicitly raise hands before direct selection; roster modification invalidates the previously chosen person. Layout tests continue to exercise direct all-player selection and the same output/button geometry. Physical Android platform Back/scroll rendering is not certified by this browser test.
