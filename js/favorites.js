import { sameTrack, toTrack } from './track.js';

/**
 * Понравившиеся треки: записи без дублей, новые сверху.
 * В отличие от истории, at здесь — время добавления в избранное.
 *
 * Чистая логика без DOM и сети.
 */
export class Favorites {
  /** @param {Array<string|object>} [initial] — сохранённые записи (старый формат — строки) */
  constructor(initial = []) {
    this._items = [];

    const saved = Array.isArray(initial) ? initial : [];
    for (const value of saved) {
      const track = toTrack(value);
      if (track.title && !this.has(track)) {
        this._items.push(track);
      }
    }
  }

  /** @returns {Array<{title: string, artist: string, art: string, at: number}>} новые сверху (копия) */
  get items() {
    return this._items.map((track) => ({ ...track }));
  }

  get size() {
    return this._items.length;
  }

  /** @param {object|string} track */
  has(track) {
    const t = typeof track === 'object' ? track : toTrack(track);
    if (!t.title) return false;
    return this._items.some((item) => sameTrack(item, t));
  }

  /**
   * Добавляет трек в понравившиеся или убирает его оттуда.
   * @param {object|string} track
   * @returns {boolean} true — трек теперь в понравившихся, false — убран
   */
  toggle(track) {
    const t = toTrack(track);
    if (!t.title) return false;

    const index = this._items.findIndex((item) => sameTrack(item, t));
    if (index !== -1) {
      this._items.splice(index, 1);
      return false;
    }

    // Сохраняем точное время эфира; если его нет — время добавления в избранное.
    this._items.unshift({ ...t, at: t.at || Date.now() });
    return true;
  }

  /**
   * Дополняет избранное обложкой и точными полями из API.
   * @param {object} track
   * @returns {boolean} true, если что-то обновилось
   */
  enrich(track) {
    const t = toTrack(track);
    if (!t.title) return false;

    let changed = false;
    for (const item of this._items) {
      if (!sameTrack(item, t)) continue;

      if (t.art && t.art !== item.art) {
        item.art = t.art;
        changed = true;
      }
      if (t.artist && t.artist !== item.artist) {
        item.artist = t.artist;
        changed = true;
      }
      if (t.title && t.title !== item.title) {
        item.title = t.title;
        changed = true;
      }
      if (item.at === 0 && t.at > 0) {
        item.at = t.at;
        changed = true;
      }
    }
    return changed;
  }
}
