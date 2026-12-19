import { sameTrack, toTrack } from './track.js';

/**
 * История треков эфира: новые сверху, повторы подряд не добавляются.
 * Каждая запись — { title, artist, art, at }.
 *
 * Чистая логика без DOM и сети. Сохранением в localStorage занимается
 * storage.js, отрисовкой — library-ui.js.
 */
export class TrackHistory {
  /**
   * @param {Array<string|object>} [initial] — сохранённые записи (новые сверху);
   *   старый формат — массив строк «Исполнитель - Название».
   * @param {object} [options]
   * @param {number} [options.limit] — сколько треков хранить
   */
  constructor(initial = [], { limit = 50 } = {}) {
    this.limit = limit;
    this._items = [];

    const saved = Array.isArray(initial) ? initial : [];
    // Идём с конца, чтобы unshift() восстановил исходный порядок «новые сверху».
    for (let i = saved.length - 1; i >= 0; i--) {
      this._push(toTrack(saved[i]));
    }
  }

  /** @returns {Array<{title: string, artist: string, art: string, at: number}>} новые сверху (копия) */
  get items() {
    return this._items.map((track) => ({ ...track }));
  }

  /**
   * Добавляет трек, если он не пустой и не совпадает с предыдущим.
   * Если совпадает — дополняет запись обложкой/автором, но не дублирует.
   * @param {object|string} track
   * @returns {boolean} true, если история изменилась
   */
  add(track) {
    const t = toTrack(track);
    if (!t.title) return false;

    const top = this._items[0];
    if (top && sameTrack(top, t)) {
      return this._mergeAt(0, t, true);
    }

    this._items.unshift({ ...t, at: t.at || Date.now() });
    this._trim();
    return true;
  }

  /**
   * Дополняет уже сохранённые записи обложкой и точными полями из API.
   * @param {object} track
   * @returns {boolean} true, если что-то обновилось
   */
  enrich(track) {
    const t = toTrack(track);
    if (!t.title) return false;

    let changed = false;
    for (let i = 0; i < this._items.length; i++) {
      if (sameTrack(this._items[i], t)) {
        // Время берём только для верхней записи (текущего трека), чтобы
        // не переписать время старого проигрывания того же трека.
        changed = this._mergeAt(i, t, i === 0) || changed;
      }
    }
    return changed;
  }

  _push(track) {
    if (!track.title) return;

    const top = this._items[0];
    if (top && sameTrack(top, track)) {
      this._mergeAt(0, track);
      return;
    }

    this._items.unshift({ ...track });
    this._trim();
  }

  _mergeAt(index, track, updateTime = false) {
    const item = this._items[index];
    let changed = false;

    if (updateTime && track.at > 0 && track.at !== item.at) {
      item.at = track.at;
      changed = true;
    }
    if (track.art && track.art !== item.art) {
      item.art = track.art;
      changed = true;
    }
    if (track.artist && track.artist !== item.artist) {
      item.artist = track.artist;
      changed = true;
    }
    if (track.title && track.title !== item.title) {
      item.title = track.title;
      changed = true;
    }

    return changed;
  }

  _trim() {
    if (this._items.length > this.limit) {
      this._items.length = this.limit;
    }
  }
}
