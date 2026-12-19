/**
 * Настройки приложения. Одно место, где меняются адрес потока и тайминги.
 */
export const CONFIG = Object.freeze({
  streamUrl: 'https://radio.datamosh.ru/listen/datamosh_radio/radio.mp3',
  stationName: 'DATAMOSH RADIO',

  /** Публичный API AzuraCast: обложка и точные поля текущего трека. */
  nowPlayingUrl: 'https://radio.datamosh.ru/api/nowplaying/datamosh_radio',
  nowPlayingPollMs: 15000,
  nowPlayingRetryMs: 30000,

  /** Пауза перед переподключением, если поток оборвался или недоступен. */
  reconnectDelayMs: 3000,

  /** Пауза перед повторной попыткой чтения названия трека (ICY). */
  metadataRetryDelayMs: 5000,

  /** Громкость по умолчанию (0…1) и ключ в localStorage для её сохранения. */
  defaultVolume: 0.8,
  volumeStorageKey: 'datamosh-radio:volume',

  /** История эфира: сколько треков помнить и где хранить. */
  historyLimit: 50,
  historyStorageKey: 'datamosh-radio:history',

  /** Понравившиеся треки. */
  favoritesStorageKey: 'datamosh-radio:favorites',
});
