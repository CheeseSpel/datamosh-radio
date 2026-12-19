# DATAMOSH RADIO

Веб-плеер для прослушивания [DATAMOSH RADIO](https://radio.datamosh.ru/listen/datamosh_radio/radio.mp3).
Статический сайт без сборки и бэкенда — подходит для GitHub Pages.

## Возможности

- воспроизведение потока MP3 192 kbps (кнопка Play / Stop);
- регулировка громкости, значение запоминается в `localStorage`;
- название и автор текущего трека из ICY-метаданных потока;
- большая обложка текущего трека и точные `artist` / `title` из публичного API AzuraCast
  (`/api/nowplaying/datamosh_radio`); если API ещё не догнал смену трека или обложки нет,
  показывается плоская заглушка в стиле сайта;
- автопереподключение, если поток оборвался или недоступен;
- управление с экрана блокировки / наушников (Media Session API, с обложкой);
- вкладка **«История»** — треки эфира, новые сверху (до 50): номер, миниатюра обложки,
  название, автор, время выхода в эфир и сердечко; повторы подряд и переподключения
  не создают дублей;
- вкладка **«Понравилось»** — треки, отмеченные сердечком ♥ в истории, с обложками;
  хранятся отдельно и не пропадают, когда вытесняются из истории.
- обложки сохраняются вместе с треками в `localStorage`; старые сохранения в виде строк
  «Исполнитель - Название» мигрируют автоматически.

История и понравившиеся хранятся в `localStorage` конкретного браузера:
они переживают перезагрузку и закрытие вкладки, но не синхронизируются между
устройствами. История пополняется, пока страница открыта и радио играет.

Время в списках — точное время выхода трека в эфир из поля `played_at` API
AzuraCast (в часовом поясе браузера). Если API недоступен, используется момент,
когда страница услышала смену трека.

## Оформление

- Плоский контрастный стиль: тёмный фон, тонкие белые рамки 1px, все углы строго 90°, без градиентов, теней и размытия.
- Компоновка: две карточки рядом — слева плеер с большой обложкой, названием и автором,
  справа «История / Понравилось»; на узких экранах карточки встают друг под другом.
- Палитра: `#10130D` Sinister (фон), `#23281A` Underworld (списки), `#3B442F` Mallardish (разделители),
  `#615E42` Shagbark Olive (скроллбар, слайдер, эквалайзер в покое), `#9A835B` Twisted Tail (вторичный текст),
  `#B81D0C` International Orange (акцент), `#741E0F` Prune (hover/нажатие акцента), `#FFFFFF` (текст, рамки, фокус).
- Шрифт **IBM Plex Sans** (латиница + кириллица, вариативный 400–700) лежит в `fonts/` и подключается через `@font-face`;
  внешних запросов к Google Fonts нет. Лицензия — `fonts/OFL.txt` (SIL Open Font License 1.1).

## Структура

```
datamosh-radio/
├── index.html          # разметка страницы
├── favicon.svg         # иконка сайта
├── css/
│   └── style.css       # оформление + @font-face
├── fonts/
│   ├── ibm-plex-sans-cyrillic.woff2   # IBM Plex Sans, кириллица (400–700)
│   ├── ibm-plex-sans-latin.woff2      # IBM Plex Sans, латиница (400–700)
│   └── OFL.txt         # лицензия шрифта (SIL OFL 1.1)
└── js/
    ├── config.js       # адрес потока и API, тайминги, лимиты, ключи localStorage
    ├── track.js        # запись трека { title, artist, art, at } и сравнение треков
    ├── icy.js          # разбор ICY-метаданных (чистая логика, без сети и DOM)
    ├── metadata.js     # чтение названия трека из потока (IcyMetadataReader)
    ├── now-playing.js  # опрос API AzuraCast: обложка и точные поля (NowPlayingService)
    ├── player.js       # воспроизведение и переподключение (RadioPlayer)
    ├── history.js      # история эфира (TrackHistory)
    ├── favorites.js    # понравившиеся треки (Favorites)
    ├── storage.js      # чтение/запись localStorage с защитой от ошибок
    ├── ui.js           # плеер и обложка в DOM (PlayerUI)
    ├── library-ui.js   # вкладки «История»/«Понравилось», строки и сердечки (LibraryUI)
    └── main.js         # точка входа: связывает модули
```

Зависимости направлены в одну сторону:

```
main.js → player.js
        → metadata.js → icy.js
        → now-playing.js
        → history.js, favorites.js, track.js, storage.js
        → ui.js, library-ui.js
        → config.js
```

`player.js`, `metadata.js` и `now-playing.js` ничего не знают о DOM и о списках треков;
`history.js`, `favorites.js`, `track.js`, `icy.js` — чистые классы без сети и DOM;
`ui.js` и `library-ui.js` только отрисовывают то, что им передали.

Название из ICY приходит мгновенно и считается основным для смены трека; API AzuraCast
может отставать на несколько секунд, поэтому его данные (обложка, автор, точное название)
применяются только к тому же треку. При расхождении опрос повторяется через 2 секунды.
Если ICY недоступен дольше 45 секунд, текущий трек и история ведутся по API.

`RadioPlayer` сообщает о состоянии событиями:
`connecting`, `playing`, `buffering`, `error`, `stopped`.

## Запуск локально

Скрипты подключены как ES-модули, поэтому открывать `index.html` двойным кликом
(`file://`) не стоит — браузер заблокирует импорты. Поднимите локальный сервер
в папке проекта:

```powershell
# если установлен Python
python -m http.server 8000

# или через Node.js
npx serve .
```

и откройте http://localhost:8000.

## Публикация на GitHub Pages

```powershell
cd C:\Users\CHS\datamosh-radio
git init -b main
git add .
git commit -m "Add DATAMOSH RADIO player"
gh repo create datamosh-radio --public --source=. --remote=origin --push
gh api -X POST repos/CheeseSpel/datamosh-radio/pages -f "source[branch]=main" -f "source[path]=/"
```

Сайт будет доступен по адресу https://cheesespel.github.io/datamosh-radio/
(статус сборки: `gh api repos/CheeseSpel/datamosh-radio/pages/builds/latest --jq .status`).

## Настройка

Адрес потока и API (`nowPlayingUrl`), название станции, задержки переподключения и опроса,
громкость по умолчанию, лимит истории и ключи `localStorage` меняются в `js/config.js`.
Палитра, шрифт и раскладка — в `css/style.css`.
