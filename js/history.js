/**
 * История треков эфира: новые сверху, повторы подряд не добавляются.
 *
 * Чистая логика без DOM и сети. Сохранением в localStorage занимается
 * storage.js, отрисовкой — library-ui.js.
 */
export class TrackHistory {
  /**
   * @param {string[]} [initial] — сохранённые названия (новые сверху)
   * @param {object} [options]
   * @param {number} [options.limit] — сколько треков хранить
   */
  constructor(initial = [], { limit = 50 } = {}) {
    this.limit = limit;
    this._items = [];

    const saved = Array.isArray(initial) ? initial : [];
    // Идём с конца, чтобы unshift() восстановил исходный порядок «новые сверху».
    for (let i = saved.length - 1; i >= 0; i--) {
      this._push(saved[i]);
    }
  }

  /** @returns {string[]} названия, новые сверху (копия) */
  get items() {
    return [...this._items];
  }

  /**
   * Добавляет трек, если он не пустой и не совпадает с предыдущим.
   * @param {string} title
   * @returns {boolean} true, если история изменилась
   */
  add(title) {
    const top = this._items[0];
    this._push(title);
    return this._items[0] !== top;
  }

  _push(title) {
    const clean = normalize(title);
    if (!clean || clean === this._items[0]) return;

    this._items.unshift(clean);
    if (this._items.length > this.limit) {
      this._items.length = this.limit;
    }
  }
}

function normalize(title) {
  return typeof title === 'string' ? title.replace(/\s+/g, ' ').trim() : '';
}
