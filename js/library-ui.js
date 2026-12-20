/**
 * Блок «История / Понравилось»: вкладки, списки треков, сердечки.
 *
 * Здесь только DOM: данные приходят из TrackHistory и Favorites, а о нажатии
 * на сердечко UI сообщает наружу через onToggleFavorite().
 */

const HEART_SVG =
  '<svg viewBox="0 0 24 24" aria-hidden="true">' +
  '<path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3' +
  'c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5' +
  'c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>';

const THUMB_EMPTY =
  '<span aria-hidden="true"><i></i><i></i><i></i></span>';

export class LibraryUI {
  constructor() {
    this._tabs = [
      { tab: document.getElementById('tab-history'), panel: document.getElementById('panel-history') },
      { tab: document.getElementById('tab-favorites'), panel: document.getElementById('panel-favorites') },
    ];
    this._historyList = document.getElementById('history-list');
    this._historyEmpty = document.getElementById('history-empty');
    this._favoritesList = document.getElementById('favorites-list');
    this._favoritesEmpty = document.getElementById('favorites-empty');

    this._onToggleFavorite = null;
    this._bindTabs();
  }

  /** @param {(track: object) => void} handler — нажатие на сердечко */
  onToggleFavorite(handler) {
    this._onToggleFavorite = handler;
  }

  /**
   * @param {Array<object>} items — записи треков, новые сверху
   * @param {(track: object) => boolean} isFavorite
   */
  renderHistory(items, isFavorite) {
    this._renderList(this._historyList, this._historyEmpty, items, (track) => {
      const liked = isFavorite(track);
      return {
        liked,
        label: liked
          ? `Убрать из понравившихся: ${trackLabel(track)}`
          : `Добавить в понравившиеся: ${trackLabel(track)}`,
      };
    });
  }

  /** @param {Array<object>} items — записи треков, новые сверху */
  renderFavorites(items) {
    this._renderList(this._favoritesList, this._favoritesEmpty, items, (track) => ({
      liked: true,
      label: `Убрать из понравившихся: ${trackLabel(track)}`,
    }));
  }

  _renderList(listEl, emptyEl, items, describe) {
    listEl.replaceChildren();

    items.forEach((track, index) => {
      const { liked, label } = describe(track);

      const row = document.createElement('li');
      row.className = 'track-row';

      const num = document.createElement('span');
      num.className = 'track-num';
      num.textContent = String(index + 1).padStart(2, '0');
      num.setAttribute('aria-hidden', 'true');

      const thumb = document.createElement('span');
      thumb.className = 'track-art';
      if (track.art) {
        const img = document.createElement('img');
        img.alt = '';
        img.loading = 'lazy';
        img.decoding = 'async';
        img.addEventListener('error', () => {
          thumb.classList.add('is-empty');
          img.remove();
        });
        img.src = track.art;
        thumb.append(img);
      } else {
        thumb.classList.add('is-empty');
      }
      const placeholder = document.createElement('span');
      placeholder.innerHTML = THUMB_EMPTY;
      thumb.append(...placeholder.childNodes);

      const info = document.createElement('div');
      info.className = 'track-info';

      const title = document.createElement('span');
      title.className = 'track-title';
      title.textContent = track.title;
      info.append(title);

      if (track.artist) {
        const artist = document.createElement('span');
        artist.className = 'track-artist';
        artist.textContent = track.artist;
        info.append(artist);
      }

      const time = document.createElement('time');
      time.className = 'track-time';
      const timeText = formatTime(track.at);
      if (timeText) {
        time.textContent = timeText;
        if (track.at) time.dateTime = new Date(track.at).toISOString();
      }

      const heart = document.createElement('button');
      heart.type = 'button';
      heart.className = liked ? 'heart is-liked' : 'heart';
      heart.setAttribute('aria-pressed', String(liked));
      heart.setAttribute('aria-label', label);
      heart.title = liked ? 'Убрать из понравившихся' : 'Нравится';
      heart.innerHTML = HEART_SVG;
      heart.addEventListener('click', () => {
        this._onToggleFavorite?.(track);
      });

      row.append(num, thumb, info, time, heart);
      listEl.append(row);
    });

    emptyEl.hidden = items.length > 0;
  }

  _bindTabs() {
    this._tabs.forEach((entry, index) => {
      entry.tab.addEventListener('click', () => this._select(index));

      entry.tab.addEventListener('keydown', (event) => {
        const dir =
          event.key === 'ArrowRight' ? 1 :
          event.key === 'ArrowLeft' ? -1 : 0;
        if (!dir) return;

        event.preventDefault();
        const next = (index + dir + this._tabs.length) % this._tabs.length;
        this._select(next);
        this._tabs[next].tab.focus();
      });
    });
  }

  _select(index) {
    this._tabs.forEach((entry, i) => {
      const active = i === index;
      entry.tab.classList.toggle('is-active', active);
      entry.tab.setAttribute('aria-selected', String(active));
      entry.tab.tabIndex = active ? 0 : -1;
      entry.panel.hidden = !active;
    });
  }
}

/** Публичный выбор вкладки по имени: 'history' или 'favorites'. */
LibraryUI.prototype.select = function select(name) {
  this._select(name === 'favorites' ? 1 : 0);
};

function trackLabel(track) {
  return track.artist ? `${track.artist} — ${track.title}` : track.title;
}

/** Время в формате ЧЧ:ММ; для другого дня — ДД.ММ ЧЧ:ММ. */
function formatTime(ms) {
  if (!ms) return '';
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) return '';

  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (sameDay) return `${hh}:${mm}`;
  const dd = String(date.getDate()).padStart(2, '0');
  const mo = String(date.getMonth() + 1).padStart(2, '0');
  return `${dd}.${mo} ${hh}:${mm}`;
}
