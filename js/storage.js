/**
 * Обёртки над localStorage: громкость, история эфира, понравившиеся.
 *
 * Любые проблемы (приватный режим, переполнение, отключённое хранилище,
 * битый JSON) не должны ломать плеер — в худшем случае вернётся значение
 * по умолчанию, а запись молча пропадёт.
 */

/**
 * @param {string} key
 * @param {number} fallback — вернётся, если сохранённого значения нет или оно некорректно
 * @param {Storage} [storage] — подменяется в тестах
 * @returns {number} громкость 0…1
 */
export function loadVolume(key, fallback, storage = safeStorage()) {
  try {
    const raw = storage?.getItem(key);
    const value = raw === null || raw === undefined ? NaN : Number(raw);
    if (Number.isFinite(value) && value >= 0 && value <= 1) return value;
  } catch (err) {
    /* localStorage недоступен */
  }
  return fallback;
}

/**
 * @param {string} key
 * @param {number} value — громкость 0…1
 * @param {Storage} [storage]
 */
export function saveVolume(key, value, storage = safeStorage()) {
  try {
    storage?.setItem(key, String(value));
  } catch (err) {
    /* не критично */
  }
}

/**
 * Читает список записей. Поддерживает и старый формат (строки
 * «Исполнитель - Название»), и новый — объекты { title, artist, art, at }.
 * Всё, что не является массивом, игнорируется.
 * @param {string} key
 * @param {Storage} [storage]
 * @returns {Array<string|object>}
 */
export function loadList(key, storage = safeStorage()) {
  try {
    const raw = storage?.getItem(key);
    if (!raw) return [];

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed.filter(
      (item) =>
        (typeof item === 'string' && item.trim() !== '') ||
        (item !== null && typeof item === 'object'),
    );
  } catch (err) {
    return [];
  }
}

/**
 * @param {string} key
 * @param {string[]} items
 * @param {Storage} [storage]
 */
export function saveList(key, items, storage = safeStorage()) {
  try {
    storage?.setItem(key, JSON.stringify(items));
  } catch (err) {
    /* не критично */
  }
}

function safeStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch (err) {
    return null; // доступ к localStorage запрещён (например, в песочнице)
  }
}
