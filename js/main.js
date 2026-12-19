import { CONFIG } from './config.js';
import { RadioPlayer } from './player.js';
import { IcyMetadataReader } from './metadata.js';
import { PlayerUI } from './ui.js';
import { TrackHistory } from './history.js';
import { Favorites } from './favorites.js';
import { LibraryUI } from './library-ui.js';
import {
  loadVolume,
  saveVolume,
  loadList,
  saveList,
} from './storage.js';

// ---------- Создание модулей ----------

const ui = new PlayerUI({ stationName: CONFIG.stationName });
const library = new LibraryUI();

const history = new TrackHistory(loadList(CONFIG.historyStorageKey), {
  limit: CONFIG.historyLimit,
});

const favorites = new Favorites(loadList(CONFIG.favoritesStorageKey));

const player = new RadioPlayer({
  url: CONFIG.streamUrl,
  reconnectDelayMs: CONFIG.reconnectDelayMs,
  volume: loadVolume(CONFIG.volumeStorageKey, CONFIG.defaultVolume),
});

const metadata = new IcyMetadataReader(CONFIG.streamUrl, {
  retryDelayMs: CONFIG.metadataRetryDelayMs,
  onTitle: (title) => {
    ui.setTrack(title);

    if (history.add(title)) {
      saveList(CONFIG.historyStorageKey, history.items);
      renderLibrary();
    }
  },
});

ui.setVolume(player.volume);
renderLibrary();

// ---------- Действия пользователя ----------

ui.onToggle(() => {
  if (player.isActive) player.stop();
  else player.play();
});

ui.onVolumeInput((value) => {
  player.setVolume(value);
  saveVolume(CONFIG.volumeStorageKey, value);
});

library.onToggleFavorite((title) => {
  favorites.toggle(title);
  saveList(CONFIG.favoritesStorageKey, favorites.items);
  renderLibrary();
});

// ---------- Состояния плеера → интерфейс ----------

player.addEventListener('connecting', () => {
  ui.setStatus('Подключение к эфиру…');
});

player.addEventListener('buffering', () => {
  ui.setStatus('Буферизация…');
});

player.addEventListener('playing', () => {
  ui.setPlaying(true);
  ui.setStatus('В эфире');
  metadata.start();
});

player.addEventListener('error', () => {
  ui.setPlaying(false);
  ui.setStatus('Поток недоступен — пробуем ещё раз…');
  metadata.stop();
});

player.addEventListener('stopped', () => {
  ui.setPlaying(false);
  ui.setStatus('');
  ui.showHint();
  metadata.stop();
});

// ---------- Управление с экрана блокировки / наушников ----------

if ('mediaSession' in navigator) {
  try {
    navigator.mediaSession.setActionHandler('play', () => player.play());
    navigator.mediaSession.setActionHandler('pause', () => player.stop());
    navigator.mediaSession.setActionHandler('stop', () => player.stop());
  } catch (err) {
    /* некоторые браузеры не поддерживают часть действий */
  }
}

// ---------- Вспомогательное ----------

/** Перерисовывает историю и понравившиеся с учётом текущих данных. */
function renderLibrary() {
  library.renderHistory(history.items, (title) => favorites.has(title));
  library.renderFavorites(favorites.items);
}
