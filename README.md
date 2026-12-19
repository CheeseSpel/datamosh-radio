# DATAMOSH RADIO

Веб-плеер для прослушивания [DATAMOSH RADIO](https://radio.datamosh.ru/listen/datamosh_radio/radio.mp3).
Статический сайт без сборки и бэкенда — подходит для GitHub Pages.

## Возможности

- воспроизведение потока MP3 192 kbps (кнопка Play / Stop);
- регулировка громкости, значение запоминается в `localStorage`;
- название текущего трека из ICY-метаданных потока;
- автопереподключение, если поток оборвался или недоступен;
- управление с экрана блокировки / наушников (Media Session API);
- вкладка **«История»** — треки эфира, новые сверху (до 50), повторы подряд
  и переподключения не создают дублей;
- вкладка **«Понравилось»** — треки, отмеченные сердечком ♥ в истории;
  хранятся отдельно и не пропадают, когда вытесняются из истории.

История и понравившиеся хранятся в `localStorage` конкретного браузера:
они переживают перезагрузку и закрытие вкладки, но не синхронизируются между
устройствами. История пополняется, пока страница открыта и радио играет.

## Оформление

- Плоский контрастный стиль: тёмный фон, тонкие белые рамки 1px, все углы строго 90°, без градиентов, теней и размытия.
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
    ├── config.js       # адрес потока, тайминги, лимиты, ключи localStorage
    ├── icy.js          # разбор ICY-метаданных (чистая логика, без сети и DOM)
    ├── metadata.js     # чтение названия трека из потока (IcyMetadataReader)
    ├── player.js       # воспроизведение и переподключение (RadioPlayer)
    ├── history.js      # история эфира (TrackHistory)
    ├── favorites.js    # понравившиеся треки (Favorites)
    ├── storage.js      # чтение/запись localStorage с защитой от ошибок
    ├── ui.js           # плеер в DOM (PlayerUI)
    ├── library-ui.js   # вкладки «История»/«Понравилось» и сердечки (LibraryUI)
    └── main.js         # точка входа: связывает модули
```

Зависимости направлены в одну сторону:

```
main.js → player.js
        → metadata.js → icy.js
        → history.js, favorites.js, storage.js
        → ui.js, library-ui.js
        → config.js
```

`player.js` и `metadata.js` ничего не знают о DOM и о списках треков;
`history.js`, `favorites.js`, `icy.js` — чистые классы без сети и DOM;
`ui.js` и `library-ui.js` только отрисовывают то, что им передали.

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

Адрес потока, название станции, задержки переподключения, громкость по умолчанию,
лимит истории и ключи `localStorage` меняются в `js/config.js`.
