# Нотатки команди

Запити до ядра, відомі проблеми, ідеї.

## UI
- main.js `api.quitToMenu()` saves the game even when `game.over` is set; ui.js works around it by removing `bez_svitla_save_v1` from localStorage in `onQuit` after a finished game. Better: skip `state.save` when `game.over`.
- ui.js sets `game.ui.selB` (selected building id; sprites.js draws a dashed outline). Harmless extra field in saves.
- Mission progress is stored in localStorage `bez_svitla_prog_v1`.
- missions.js reads `game.ai.waves` (contract in DESIGN/task) and counts enemies as units with `owner !== 'player'`.
- unitcore sets `u.moving = true` but never resets it; sprites.js uses `u.path.length` for walk bob instead.
