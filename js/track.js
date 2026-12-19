/**
 * Работа с записью трека: название, автор, обложка, время.
 *
 * Запись трека — обычный объект:
 *   { title, artist, art, at }
 * где at — момент (ms), когда трек появился в истории или был добавлен
 * в понравившиеся (0 — время неизвестно, например у старых записей).
 */

export function normalizeText(value) {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
}

/**
 * Разбирает строку ICY вида «Исполнитель - Название».
 * @param {string} raw
 * @returns {{ artist: string, title: string }}
 */
export function splitIcyTitle(raw) {
  const text = normalizeText(raw);
  const sep = text.indexOf(' - ');

  if (sep > 0) {
    const artist = text.slice(0, sep).trim();
    const title = text.slice(sep + 3).trim();
    if (artist && title) return { artist, title };
  }

  return { artist: '', title: text };
}

/**
 * Приводит строку из localStorage или объект к записи трека.
 * Старые сохранения — просто строки «Исполнитель - Название».
 * @param {unknown} value
 * @returns {{ title: string, artist: string, art: string, at: number }}
 */
export function toTrack(value) {
  if (typeof value === 'string') {
    const parsed = splitIcyTitle(value);
    return { title: parsed.title, artist: parsed.artist, art: '', at: 0 };
  }

  if (!value || typeof value !== 'object') {
    return { title: '', artist: '', art: '', at: 0 };
  }

  let title = normalizeText(value.title);
  let artist = normalizeText(value.artist);

  if (!title && typeof value.text === 'string') {
    const parsed = splitIcyTitle(value.text);
    title = parsed.title;
    if (!artist) artist = parsed.artist;
  }

  return {
    title,
    artist,
    art: typeof value.art === 'string' ? value.art.trim() : '',
    at: Number.isFinite(value.at) && value.at > 0 ? value.at : 0,
  };
}

/**
 * Ключ трека для сравнения: «автор - название» в нижнем регистре.
 * @param {{ title?: string, artist?: string } | string} track
 */
export function trackKey(track) {
  const t = typeof track === 'string' ? toTrack(track) : track || {};
  const title = normalizeText(t.title).toLowerCase();
  const artist = normalizeText(t.artist).toLowerCase();

  return artist && title ? `${artist} - ${title}` : title;
}

/**
 * Один и тот же ли трек. Если у одной из записей нет автора (например,
 * ICY отдал только название), сравниваем по названию.
 */
export function sameTrack(a, b) {
  const ta = typeof a === 'string' ? toTrack(a) : a;
  const tb = typeof b === 'string' ? toTrack(b) : b;
  if (!ta?.title || !tb?.title) return false;

  if (trackKey(ta) === trackKey(tb)) return true;
  if (!ta.artist || !tb.artist) {
    return normalizeText(ta.title).toLowerCase() === normalizeText(tb.title).toLowerCase();
  }

  return false;
}

/** Подпись трека для aria-label и подсказок. */
export function trackLabel(track) {
  const t = toTrack(track);
  return t.artist ? `${t.artist} — ${t.title}` : t.title;
}
