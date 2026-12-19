import { toTrack } from './track.js';

/**
 * Текущая песня из публичного API AzuraCast.
 *
 * API отдаёт не только название, но и обложку и точные поля:
 *   now_playing.song.{ artist, title, album, art }
 *   playing_next.song.{ ... }
 *   song_history[].song.{ ... }
 *
 * Модуль только забирает данные и сообщает наружу; DOM и историю он не трогает.
 */

/**
 * @param {unknown} data — ответ /api/nowplaying/<shortcode>
 * @returns {{ current: object|null, next: object|null, history: object[] }}
 */
export function parseNowPlaying(data) {
  const reading = Array.isArray(data) ? data[0] : data;
  if (!reading) return { current: null, next: null, history: [] };

  const current = reading.now_playing?.song
    ? withPlayedAt(toTrack(reading.now_playing.song), reading.now_playing)
    : null;
  const next = reading.playing_next?.song ? toTrack(reading.playing_next.song) : null;
  const history = (Array.isArray(reading.song_history) ? reading.song_history : [])
    .map((entry) => (entry?.song ? withPlayedAt(toTrack(entry.song), entry) : null))
    .filter((track) => track?.title)
    .slice(0, 10);

  return {
    current: current?.title ? current : null,
    next: next?.title ? next : null,
    history,
  };
}

/**
 * AzuraCast отдаёт played_at в секундах — это точное время, когда трек
 * пошёл в эфир. Переводим в миллисекунды, как во всём проекте.
 * @param {object} track
 * @param {{ played_at?: number }} entry
 */
function withPlayedAt(track, entry) {
  const playedAt = Number(entry?.played_at);
  if (Number.isFinite(playedAt) && playedAt > 0) {
    track.at = playedAt * 1000;
  }
  return track;
}

export class NowPlayingService {
  /**
   * @param {string} url — например, https://radio.datamosh.ru/api/nowplaying/datamosh_radio
   * @param {object} options
   * @param {(update: {current: object|null, next: object|null, history: object[]}) => (number|void)} options.onUpdate
   *   может вернуть задержку (мс) до следующего опроса вместо pollMs
   * @param {number} [options.pollMs] — период опроса, пока идёт эфир
   * @param {number} [options.retryMs] — пауза после неудачного запроса
   */
  constructor(url, { onUpdate, pollMs = 15000, retryMs = 30000 } = {}) {
    this.url = url;
    this.onUpdate = onUpdate;
    this.pollMs = pollMs;
    this.retryMs = retryMs;

    this._running = false;
    this._timer = null;
    this._abort = null;
  }

  /** Запускает опрос (идемпотентно). */
  start() {
    if (this._running) return;
    this._running = true;
    this._poll();
  }

  /** Останавливает опрос и отменяет текущий запрос. */
  stop() {
    this._running = false;
    clearTimeout(this._timer);
    this._timer = null;
    if (this._abort) {
      this._abort.abort();
      this._abort = null;
    }
  }

  async _poll() {
    if (!this._running) return;

    const ctrl = new AbortController();
    this._abort = ctrl;

    try {
      const res = await fetch(this.url, {
        cache: 'no-store',
        signal: ctrl.signal,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const data = await res.json();
      let nextDelay = this.pollMs;
      if (this._running) {
        const result = this.onUpdate?.(parseNowPlaying(data));
        if (typeof result === 'number' && result > 0) nextDelay = result;
      }
      this._schedule(nextDelay);
    } catch (err) {
      if (ctrl.signal.aborted) return; // остановили вручную
      this._schedule(this.retryMs);
    } finally {
      if (this._abort === ctrl) this._abort = null;
    }
  }

  _schedule(ms) {
    clearTimeout(this._timer);
    this._timer = null;
    if (!this._running) return;
    this._timer = setTimeout(() => this._poll(), ms);
  }
}
