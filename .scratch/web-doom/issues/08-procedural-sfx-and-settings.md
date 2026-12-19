# 08: Procedural SFX and settings

**What to build:** The game sounds like a retro shooter without any audio files: firing, hits, **Enemy** alerts, attacks, pain, and deaths, fireballs, **Pickup**s, hurt, death, and the **Exit** each play a synthesized WebAudio sound driven by **Session** events, unlocked on the first user gesture, with no music. Title and pause screens gain settings for mouse sensitivity and master volume that apply live, persist across reloads, and fall back to safe defaults when stored values are missing or invalid.

**Blocked by:** 04 (Shotgun, Pickups, and weapon switching), 05 (Imp fireballs and Demon rush), 06 (Exit, victory, and Run lifecycle)

**Status:** resolved

- [x] Every **Session** domain event mapped in the spec plays a distinct procedural SFX (empty click, **Fist** swing/hit, **Pistol** and **Shotgun** shots, **Enemy** alert/attack/pain/death per kind, fireball launch/impact, **Pickup** collected, **Weapon** picked up, **Player** hurt/death, **Exit** used); there are no audio files and no music.
- [x] Audio stays silent before the first user gesture and unlocks correctly after it, with no console errors.
- [x] The mouse sensitivity setting changes mouse yaw response live, and the master volume setting controls the loudness of all SFX live, including mute at 0.
- [x] Settings are editable on both the title screen and the pause screen, persist in `localStorage` across reloads, and missing or corrupted stored values fall back to safe defaults.
- [x] **Session** tests confirm the events that drive audio all fire at the right moments; the pure settings-validation helper is unit-tested; the thin WebAudio, DOM, and storage adapters are verified manually in the browser.
- [x] Manual browser check passes: every action makes a sound after the first click, sensitivity and volume changes take effect immediately, and both settings survive a page reload.

## Comments

### Реализация и проверка — 2026-12-19

- Добавлен браузерный синтезатор WebAudio: 29 различных сигналов для всех типов событий Session, видов Enemy, Weapon и Pickup. Осцилляторы, шум и огибающие генерируются без аудиофайлов; все голоса проходят через один master gain и освобождают узлы по завершении.
- AudioContext создаётся только после доверенного нажатия клавиши или указателя; отказ resume не прерывает игру и допускает повторную попытку при следующем жесте.
- На титульном экране и в паузе доступны чувствительность мыши 0.25–3× и громкость 0–100%. Значения применяются сразу и сохраняются в `web-doom.settings.v1`; некорректные поля получают значения по умолчанию независимо друг от друга. Громкость по умолчанию — 100%, согласно спецификации. Недоступность localStorage не мешает игре.
- Исправлены сопутствующие ошибки: Exit не активируется через закрывающие его стены; Start заблокирован до загрузки ресурсов, ошибка загрузки имеет кнопку повторной попытки; при отказе Pointer Lock работают мышь над игровым полем и поворот Q/C, есть подсказка и повторная попытка захвата. Потеря фокуса ставит Run на паузу. Короткий клик выстрела сохраняется до ближайшего тика.
- `npm test`: 155 тестов в 13 файлах проходят. Добавлены регрессия Exit, проверка повреждённых/граничных настроек и проверка полноты и различимости звуковых сигналов. Существующие Session-тесты проверяют события боя, Pickup и жизненного цикла Run.
- `npm run build` и `git diff --check` проходят.
- Проверено в настоящем headless Chromium с WebAudio и осмотром снимков титульного экрана и паузы: до первого жеста AudioContext отсутствует; все 29 сигналов дают ненулевой выход и освобождают голоса; master mute даёт нулевой сигнал. Настройки меняются клавиатурой, синхронизируются между экранами и переживают reload; повреждённое хранилище восстанавливает defaults. Поворот мышью на 100 px даёт 0.24 rad при 1× и 0.72 rad при 3×. Пауза замораживает snapshot. Проверены отказ Pointer Lock, короткий клик выстрела, блокировка запуска при ошибке PNG и успешная повторная загрузка. Ошибок JavaScript нет.
- Проверки Firefox и Safari в этой сессии не выполнялись; браузерные проверки выше автоматизированы, визуальная проверка выполнена по снимкам.
