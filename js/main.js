import { CONFIG } from './config.js';
import { RadioPlayer } from './player.js';
import { IcyMetadataReader } from './metadata.js';
import { NowPlayingService } from './now-playing.js';
import { PlayerUI } from './ui.js';
import { TrackHistory } from './history.js';
import { Favorites } from './favorites.js';
import { LibraryUI } from './library-ui.js';
import { EqVisualizer } from './visualizer.js';
import { initInstallPrompt } from './install.js';
import { sameTrack, splitIcyTitle, trackKey, trackLabel } from './track.js';
import {
  loadVolume,
  saveVolume,
  loadList,
  saveList,
} from './storage.js';

/** Сколько ICY-названию доверять больше, чем API (если ICY замолчал). */
const ICY_TRUST_MS = 45000;
/** Как часто перепроверять API, если он ещё не догнал ICY. */
const API_MISMATCH_RETRY_MS = 2000;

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

const visualizer = new EqVisualizer(
  player.audio,
  document.querySelectorAll('.eq span'),
  { onGain: (gain) => player.setOutputGain(gain) },
);

/**
 * Что сейчас показано в плеере. ICY приходит мгновенно, а API AzuraCast
 * может отставать на несколько секунд после смены трека, поэтому точные
 * поля и обложка из API применяются только к тому же треку.
 */
let displayed = null;
let lastIcyTrack = null;
let icyAt = 0;
let lastApiKey = '';

const metadata = new IcyMetadataReader(CONFIG.streamUrl, {
  retryDelayMs: CONFIG.metadataRetryDelayMs,
  onTitle: (raw) => {
    const parsed = splitIcyTitle(raw);
    const same = Boolean(displayed && sameTrack(displayed, parsed));

    lastIcyTrack = parsed;
    icyAt = Date.now();
    displayed = parsed;

    // Если трек сменился, старая обложка уже не подходит — показываем
    // заглушку, пока API не пришлёт обложку нового трека.
    ui.setTrack(parsed, { keepArt: same, clearArt: !same });

    if (history.add(parsed)) {
      saveHistory();
    }
  },
});

const nowPlaying = new NowPlayingService(CONFIG.nowPlayingUrl, {
  pollMs: CONFIG.nowPlayingPollMs,
  retryMs: CONFIG.nowPlayingRetryMs,
  onUpdate: ({ current }) => {
    if (!current) return;

    const icyFresh = lastIcyTrack && Date.now() - icyAt < ICY_TRUST_MS;

    if (icyFresh && !sameTrack(lastIcyTrack, current)) {
      // API ещё показывает предыдущий трек — не откатываем интерфейс назад.
      return API_MISMATCH_RETRY_MS;
    }

    const same = Boolean(displayed && sameTrack(displayed, current));
    displayed = current;
    ui.setTrack(current, { keepArt: same });

    let historyChanged;
    let favoritesChanged;

    if (icyFresh) {
      // Трек уже добавлен из ICY — только дополняем запись обложкой и автором.
      historyChanged = history.add(current);
      historyChanged = history.enrich(current) || historyChanged;
      favoritesChanged = favorites.enrich(current);
    } else {
      // ICY недоступен — ведём историю по API.
      const key = trackKey(current);
      const changed = key !== lastApiKey;
      lastApiKey = key;

      historyChanged = changed ? history.add(current) : false;
      historyChanged = history.enrich(current) || historyChanged;
      favoritesChanged = favorites.enrich(current);
    }

    if (historyChanged) saveList(CONFIG.historyStorageKey, history.items);
    if (favoritesChanged) saveList(CONFIG.favoritesStorageKey, favorites.items);
    if (historyChanged || favoritesChanged) renderLibrary();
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

library.onToggleFavorite((track) => {
  favorites.toggle(track);
  saveList(CONFIG.favoritesStorageKey, favorites.items);
  renderLibrary();
});

// Сердечко в строке управления: быстрое избранное для текущего трека.
ui.onToggleFavorite(toggleCurrentFavorite);

// ---------- Мобильная навигация: Радио / Избранное / История ----------

const mobileTabs = [...document.querySelectorAll('.mobile-tab')];

function setMobileView(view) {
  document.body.dataset.mobileView = view;
  mobileTabs.forEach((tab) => {
    const active = tab.dataset.view === view;
    tab.classList.toggle('is-active', active);
    tab.setAttribute('aria-pressed', String(active));
  });
  if (view !== 'radio') library.select(view);
}

mobileTabs.forEach((tab) => {
  tab.addEventListener('click', () => setMobileView(tab.dataset.view));
});

// ---------- Состояния плеера → интерфейс ----------

player.addEventListener('connecting', () => {
  ui.setPaused(false);
  ui.setStatus('Подключение к эфиру…');
  visualizer.start();
});

player.addEventListener('buffering', () => {
  ui.setStatus('Буферизация…');
});

player.addEventListener('playing', () => {
  ui.setPlaying(true);
  ui.setStatus('В эфире');
  metadata.start();
  nowPlaying.start();
  visualizer.start();
});

player.addEventListener('error', () => {
  ui.setPlaying(false);
  ui.setStatus('Поток недоступен — пробуем ещё раз…');
  resetTrackSources();
  visualizer.stop();
  metadata.stop();
  nowPlaying.stop();
});

player.addEventListener('stopped', () => {
  ui.setPlaying(false);
  visualizer.stop();

  if (displayed) {
    // Пауза: трек остаётся на экране, обложка размывается и показывает знак
    // паузы. ICY и API продолжают работать, поэтому название и обложка
    // обновляются, даже пока звук выключен.
    ui.setStatus('Пауза');
    ui.setPaused(true);
  } else {
    ui.setStatus('');
    resetTrackSources();
    ui.showHint();
    metadata.stop();
    nowPlaying.stop();
  }
});

// ---------- Установка как приложения ----------

initInstallPrompt();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js', { updateViaCache: 'none' })
      .catch(() => {
        /* офлайн-режим просто не включится — сайт работает как обычно */
      });
  });
}

// ---------- Управление с экрана блокировки / наушников ----------

if ('mediaSession' in navigator) {
  const actions = {
    play: () => player.play(),
    pause: () => player.stop(),
    stop: () => player.stop(),
    // На экране блокировки и в уведомлении кнопки ⏮ / ⏭ переключают ♥
    // текущего трека: добавить в избранное или убрать оттуда. В эфире нет
    // переключения треков, поэтому эти кнопки свободны.
    previoustrack: () => toggleCurrentFavorite(),
    nexttrack: () => toggleCurrentFavorite(),
  };

  for (const [action, handler] of Object.entries(actions)) {
    try {
      navigator.mediaSession.setActionHandler(action, handler);
    } catch (err) {
      /* некоторые браузеры не поддерживают часть действий */
    }
  }
}

// ---------- Вспомогательное ----------

/** Перерисовывает историю и понравившиеся с учётом текущих данных. */
function renderLibrary() {
  library.renderHistory(history.items, (track) => favorites.has(track));
  library.renderFavorites(favorites.items);
  syncQuickFavorite();
}

/**
 * Текущий трек для избранного: поля из API/ICY, дополненные записью из
 * истории (автор, обложка, точное время эфира), если они там уже есть.
 * @returns {{ title: string, artist: string, art: string, at: number } | null}
 */
function currentTrackForFavorites() {
  if (!displayed?.title) return null;

  const match = history.items.find((item) => sameTrack(item, displayed));
  return {
    ...displayed,
    artist: displayed.artist || match?.artist || '',
    art: displayed.art || match?.art || '',
    at: displayed.at || match?.at || 0,
  };
}

/**
 * Добавляет текущий трек в избранное или убирает его оттуда.
 * Используется сердечком в плеере и кнопками ⏮/⏭ на экране блокировки.
 */
function toggleCurrentFavorite() {
  const track = currentTrackForFavorites();
  if (!track) return;

  favorites.toggle(track);
  saveList(CONFIG.favoritesStorageKey, favorites.items);
  renderLibrary();
}

/** Синхронизирует сердечко быстрого избранного с текущим треком. */
function syncQuickFavorite() {
  const track = currentTrackForFavorites();
  ui.setFavorite({
    visible: Boolean(track),
    liked: Boolean(track && favorites.has(track)),
    label: track ? trackLabel(track) : '',
  });
}

/** Сохраняет историю и перерисовывает списки. */
function saveHistory() {
  saveList(CONFIG.historyStorageKey, history.items);
  renderLibrary();
}

/** Сбрасывает состояние текущего трека при остановке/ошибке эфира. */
function resetTrackSources() {
  displayed = null;
  lastIcyTrack = null;
  icyAt = 0;
  lastApiKey = '';
  syncQuickFavorite();
}
