/**
 * Понравившиеся треки: названия без дублей, новые сверху.
 *
 * Чистая логика без DOM и сети. Названия сравниваются после нормализации
 * пробелов, поэтому один и тот же трек, заигравший повторно, не задваивается.
 */
export class Favorites {
  /** @param {string[]} [initial] — сохранённые названия */
  constructor(initial = []) {
    this._items = [];
    this._set = new Set();

    for (const title of Array.isArray(initial) ? initial : []) {
      const clean = normalize(title);
      if (!clean || this._set.has(clean)) continue;

      this._set.add(clean);
      this._items.push(clean);
    }
  }

  /** @returns {string[]} названия, новые сверху (копия) */
  get items() {
    return [...this._items];
  }

  get size() {
    return this._items.length;
  }

  /** @param {string} title */
  has(title) {
    return this._set.has(normalize(title));
  }

  /**
   * Добавляет трек в понравившиеся или убирает его оттуда.
   * @param {string} title
   * @returns {boolean} true — трек теперь в понравившихся, false — убран
   */
  toggle(title) {
    const clean = normalize(title);
    if (!clean) return false;

    if (this._set.has(clean)) {
      this._set.delete(clean);
      this._items = this._items.filter((item) => item !== clean);
      return false;
    }

    this._push(clean);
    return true;
  }

  _push(title) {
    const clean = normalize(title);
    if (!clean || this._set.has(clean)) return;

    this._set.add(clean);
    this._items.unshift(clean);
  }
}

function normalize(title) {
  return typeof title === 'string' ? title.replace(/\s+/g, ' ').trim() : '';
}
